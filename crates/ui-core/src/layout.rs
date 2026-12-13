//! Layout-tree operations (docs/spec/panels.md, layout schema version 1, see the spec).
//! A node is addressed by its path from the root: "" is the root, then one 'a' or 'b' per split.
//! Every operation returns a new layout, or `None` when it is not allowed.
//! "Single" kinds (registry min = max = 1, e.g. a main viewer panel) can neither be added a
//! second time nor have their area closed.
use crate::panel::{Layout, Node, PanelDef, Tab, MAX_DEPTH, RATIO_MAX, RATIO_MIN};

/// The optional `side` of `split` / `splitTab`: absent or "after" = false, "before" = true, anything else = None (refused).
pub fn parse_side(side: Option<&str>) -> Option<bool> {
    match side {
        None | Some("after") => Some(false),
        Some("before") => Some(true),
        Some(_) => None,
    }
}

pub fn is_single(registry: &[PanelDef], kind: &str) -> bool {
    registry.iter().any(|d| d.kind == kind && d.min_instances == 1 && d.max_instances == Some(1))
}

/// A path is only 'a' and 'b' characters (anything else, including non-ASCII, is not a path).
fn valid_path(p: &str) -> bool {
    p.bytes().all(|c| c == b'a' || c == b'b')
}

fn clamp(r: f64) -> f64 {
    r.clamp(RATIO_MIN, RATIO_MAX)
}

fn split_node(axis: &str, ratio: f64, a: Node, b: Node) -> Node {
    Node::Split { axis: axis.to_string(), ratio, a: Box::new(a), b: Box::new(b) }
}

impl Layout {
    pub fn node(&self, path: &str) -> Option<&Node> {
        let mut node = &self.root;
        for step in path.chars() {
            node = match (node, step) {
                (Node::Split { a, .. }, 'a') => a,
                (Node::Split { b, .. }, 'b') => b,
                _ => return None,
            };
        }
        Some(node)
    }

    pub fn area(&self, path: &str) -> Option<(&Vec<Tab>, usize, bool)> {
        match self.node(path)? {
            Node::Area { tabs, active, collapsed } => Some((tabs, *active, *collapsed)),
            Node::Split { .. } => None,
        }
    }

    /// Every area path in drawing order ("a" before "b").
    pub fn area_paths(&self) -> Vec<String> {
        fn walk(n: &Node, p: String, out: &mut Vec<String>) {
            match n {
                Node::Area { .. } => out.push(p),
                Node::Split { a, b, .. } => {
                    walk(a, format!("{p}a"), out);
                    walk(b, format!("{p}b"), out);
                }
            }
        }
        let mut out = vec![];
        walk(&self.root, String::new(), &mut out);
        out
    }

    fn replacing(&self, path: &str, new: Node) -> Option<Layout> {
        let mut out = self.clone();
        let mut node = &mut out.root;
        for step in path.chars() {
            node = match (node, step) {
                (Node::Split { a, .. }, 'a') => a,
                (Node::Split { b, .. }, 'b') => b,
                _ => return None,
            };
        }
        *node = new;
        Some(out)
    }

    fn removing(&self, path: &str) -> Option<Layout> {
        let last = path.chars().last()?;
        let parent = &path[..path.len() - 1];
        match self.node(parent)? {
            Node::Split { a, b, .. } => {
                let other = if last == 'a' { b } else { a };
                self.replacing(parent, (**other).clone())
            }
            Node::Area { .. } => None,
        }
    }

    /// The area becomes a split: the area first, a new area with `kind` second.
    pub fn split(&self, reg: &[PanelDef], path: &str, axis: &str, ratio: f64, kind: &str, id: Option<&str>) -> Option<Layout> {
        self.split_at(reg, path, axis, ratio, kind, id, false)
    }

    /// Like `split`, and `before` puts the new area first (left of / above the old one). `ratio` is the share of
    /// the first child: the old area when `before` is false, the new area when it is true.
    #[allow(clippy::too_many_arguments)]
    pub fn split_at(&self, reg: &[PanelDef], path: &str, axis: &str, ratio: f64, kind: &str, id: Option<&str>, before: bool) -> Option<Layout> {
        if (axis != "h" && axis != "v") || !ratio.is_finite() || path.len() >= MAX_DEPTH || is_single(reg, kind) || !reg.iter().any(|d| d.kind == kind) {
            return None;
        }
        if let Some(max) = reg.iter().find(|d| d.kind == kind).and_then(|d| d.max_instances) {
            let have = self.area_paths().iter().filter_map(|p| self.area(p)).flat_map(|(t, _, _)| t.iter()).filter(|t| t.kind == kind).count();
            if have >= max {
                return None;
            }
        }
        let (tabs, active, collapsed) = self.area(path)?;
        let old = Node::Area { tabs: tabs.clone(), active, collapsed };
        let id = match id {
            Some(i) if !i.is_empty() && !self.tab_ids().iter().any(|x| x == i) => i.to_string(),
            Some(_) => return None,
            None => self.fresh_id(),
        };
        let new = Node::Area { tabs: vec![Tab { id, kind: kind.to_string() }], active: 0, collapsed: false };
        if before {
            self.replacing(path, split_node(axis, clamp(ratio), new, old))
        } else {
            self.replacing(path, split_node(axis, clamp(ratio), old, new))
        }
    }

    /// Moves the tab at `index` out of an area that holds two or more tabs into a new area beside it, keeping
    /// the tab id (undoes a `join`). `before` puts the new area left of / above the old one; `ratio` is the
    /// share of the first child.
    pub fn split_tab(&self, path: &str, index: usize, axis: &str, ratio: f64, before: bool) -> Option<Layout> {
        if (axis != "h" && axis != "v") || !ratio.is_finite() || path.len() >= MAX_DEPTH {
            return None;
        }
        let (tabs, active, collapsed) = self.area(path)?;
        if tabs.len() < 2 || index >= tabs.len() {
            return None;
        }
        let mut rest = tabs.clone();
        let moved = rest.remove(index);
        let active = if active > index { active - 1 } else { active.min(rest.len() - 1) };
        let old = Node::Area { tabs: rest, active, collapsed };
        let new = Node::Area { tabs: vec![moved], active: 0, collapsed: false };
        if before {
            self.replacing(path, split_node(axis, clamp(ratio), new, old))
        } else {
            self.replacing(path, split_node(axis, clamp(ratio), old, new))
        }
    }

    /// Drag a tab to the edge of an area: the tab (id kept) leaves `from` and gets a new area beside `to`
    /// (`before` = left of / above). An area left with no tab goes away. Within one area this is `split_tab`.
    pub fn move_tab_to_edge(&self, from: &str, tab: usize, to: &str, axis: &str, ratio: f64, before: bool) -> Option<Layout> {
        if from == to {
            return self.split_tab(to, tab, axis, ratio, before);
        }
        if (axis != "h" && axis != "v") || !ratio.is_finite() || to.len() >= MAX_DEPTH {
            return None;
        }
        let (st, sa, sc) = self.area(from)?;
        let (tt, ta, tc) = self.area(to)?;
        if tab >= st.len() {
            return None;
        }
        let mut rest = st.clone();
        let moved = rest.remove(tab);
        let old = Node::Area { tabs: tt.clone(), active: ta, collapsed: tc };
        let new = Node::Area { tabs: vec![moved], active: 0, collapsed: false };
        let node = if before { split_node(axis, clamp(ratio), new, old) } else { split_node(axis, clamp(ratio), old, new) };
        // `to` is a leaf, so replacing it never moves the path of `from`
        let next = self.replacing(to, node)?;
        if rest.is_empty() {
            next.removing(from)
        } else {
            let active = if sa > tab { sa - 1 } else { sa.min(rest.len() - 1) };
            next.replacing(from, Node::Area { tabs: rest, active, collapsed: sc })
        }
    }

    /// Moves the tab at `index` of `from` into a new area along a whole edge of the window: the new area sits
    /// before (left / top) or after (right / bottom) everything else, spanning the full height or width.
    /// `ratio` is the share of the first child. An area left empty is removed. With only one area holding only
    /// this tab there is nothing to do (None).
    pub fn move_tab_to_window_edge(&self, from: &str, tab: usize, axis: &str, ratio: f64, before: bool) -> Option<Layout> {
        if (axis != "h" && axis != "v") || !ratio.is_finite() {
            return None;
        }
        let (st, sa, sc) = self.area(from)?;
        if tab >= st.len() || (st.len() == 1 && from.is_empty()) {
            return None;
        }
        let mut rest = st.clone();
        let moved = rest.remove(tab);
        let next = if rest.is_empty() {
            self.removing(from)?
        } else {
            let active = if sa > tab { sa - 1 } else { sa.min(rest.len() - 1) };
            self.replacing(from, Node::Area { tabs: rest, active, collapsed: sc })?
        };
        if next.area_paths().iter().any(|p| p.len() >= MAX_DEPTH) {
            return None;
        }
        let new = Node::Area { tabs: vec![moved], active: 0, collapsed: false };
        let old = next.root;
        let root = if before { split_node(axis, clamp(ratio), new, old) } else { split_node(axis, clamp(ratio), old, new) };
        Some(Layout { root })
    }

    /// Two areas of the same split become one: `keep` takes over `remove`'s tabs.
    pub fn join(&self, keep: &str, remove: &str) -> Option<Layout> {
        if !valid_path(keep) || !valid_path(remove) || keep == remove || keep.is_empty() || remove.is_empty() || keep[..keep.len() - 1] != remove[..remove.len() - 1] {
            return None;
        }
        let (kt, ka, kc) = self.area(keep)?;
        let (gt, _, _) = self.area(remove)?;
        let mut tabs = kt.clone();
        tabs.extend(gt.iter().cloned());
        self.replacing(&keep[..keep.len() - 1], Node::Area { tabs, active: ka, collapsed: kc })
    }

    pub fn swap(&self, first: &str, second: &str) -> Option<Layout> {
        if first == second {
            return None;
        }
        let x = self.node(first).filter(|n| matches!(n, Node::Area { .. }))?.clone();
        let y = self.node(second).filter(|n| matches!(n, Node::Area { .. }))?.clone();
        self.replacing(first, y)?.replacing(second, x)
    }

    /// One tab goes to place `index` of area `to` and is shown there. Within one area, `index`
    /// counts after the tab has been taken out. An area left with no tab goes away.
    pub fn move_tab(&self, from: &str, tab: usize, to: &str, index: usize) -> Option<Layout> {
        let (st, sa, sc) = self.area(from)?;
        let (tt, _, tc) = self.area(to)?;
        let mut stabs = st.clone();
        let mut sactive = sa;
        if tab >= stabs.len() {
            return None;
        }
        let kind = stabs.remove(tab);
        if tab < sactive {
            sactive -= 1;
        }
        sactive = sactive.min(stabs.len().saturating_sub(1));
        let (mut ttabs, tcoll) = if from == to { (stabs.clone(), sc) } else { (tt.clone(), tc) };
        if index > ttabs.len() {
            return None;
        }
        ttabs.insert(index, kind);
        let moved = self.replacing(to, Node::Area { tabs: ttabs, active: index, collapsed: tcoll })?;
        if from == to {
            Some(moved)
        } else if stabs.is_empty() {
            moved.removing(from)
        } else {
            moved.replacing(from, Node::Area { tabs: stabs, active: sactive, collapsed: sc })
        }
    }

    pub fn resize(&self, path: &str, ratio: f64) -> Option<Layout> {
        if !ratio.is_finite() {
            return None;
        }
        match self.node(path)? {
            Node::Split { axis, a, b, .. } => self.replacing(path, Node::Split { axis: axis.clone(), ratio: clamp(ratio), a: a.clone(), b: b.clone() }),
            Node::Area { .. } => None,
        }
    }

    /// Shows tab `index` of the area. Out of range is not allowed.
    pub fn activate(&self, path: &str, index: usize) -> Option<Layout> {
        let (tabs, _, collapsed) = self.area(path)?;
        if index >= tabs.len() {
            return None;
        }
        self.replacing(path, Node::Area { tabs: tabs.clone(), active: index, collapsed })
    }

    /// Changes the kind of tab `index` in place (Blender's editor-type menu). The tab keeps its id, so the host keeps
    /// whatever state it stores under that id. Not allowed: an unregistered kind, a single kind either way (it cannot
    /// be replaced and cannot be made twice), or a kind already at its `maxInstances`.
    pub fn set_kind(&self, reg: &[PanelDef], path: &str, index: usize, kind: &str) -> Option<Layout> {
        let (tabs, active, collapsed) = self.area(path)?;
        let tab = tabs.get(index)?;
        let def = reg.iter().find(|d| d.kind == kind)?;
        if tab.kind == kind {
            return Some(self.clone());
        }
        if is_single(reg, &tab.kind) || is_single(reg, kind) {
            return None;
        }
        if let Some(max) = def.max_instances {
            let have = self.area_paths().iter().filter_map(|p| self.area(p)).flat_map(|(t, _, _)| t.iter()).filter(|t| t.kind == kind).count();
            if have >= max {
                return None;
            }
        }
        let mut tabs = tabs.clone();
        tabs[index].kind = kind.to_string();
        self.replacing(path, Node::Area { tabs, active, collapsed })
    }

    pub fn set_collapsed(&self, path: &str, collapsed: bool) -> Option<Layout> {
        let (tabs, active, _) = self.area(path)?;
        self.replacing(path, Node::Area { tabs: tabs.clone(), active, collapsed })
    }

    /// Adds a tab of `kind` at the end of an area and shows it (duplicate a tab, reopen a closed one). `id` (optional) must be
    /// unused. Refused for an unknown kind, a required single kind, or when `maxInstances` is reached.
    pub fn add_tab(&self, reg: &[PanelDef], path: &str, kind: &str, id: Option<&str>) -> Option<Layout> {
        let (tabs, _, collapsed) = self.area(path)?;
        let def = reg.iter().find(|d| d.kind == kind)?;
        if is_single(reg, kind) {
            return None;
        }
        if let Some(max) = def.max_instances {
            let have = self.area_paths().iter().filter_map(|p| self.area(p)).flat_map(|(t, _, _)| t.iter()).filter(|t| t.kind == kind).count();
            if have >= max {
                return None;
            }
        }
        let id = match id {
            Some(i) if !i.is_empty() && !self.tab_ids().iter().any(|x| x == i) => i.to_string(),
            Some(_) => return None,
            None => self.fresh_id(),
        };
        let mut rest = tabs.clone();
        rest.push(Tab { id, kind: kind.to_string() });
        let active = rest.len() - 1;
        self.replacing(path, Node::Area { tabs: rest, active, collapsed })
    }

    /// Closes one tab of an area (the area itself goes when it was the last tab, like `close`). Refused for a required
    /// single kind, or when it would leave fewer than `minInstances` of its kind. The shown tab stays shown when it can.
    pub fn close_tab(&self, reg: &[PanelDef], path: &str, index: usize) -> Option<Layout> {
        let (tabs, active, collapsed) = self.area(path)?;
        let tab = tabs.get(index)?;
        if tabs.len() == 1 {
            return self.close(reg, path);
        }
        if is_single(reg, &tab.kind) {
            return None;
        }
        if let Some(d) = reg.iter().find(|d| d.kind == tab.kind && d.min_instances > 0) {
            let all = self.area_paths().iter().filter_map(|p| self.area(p)).flat_map(|(t, _, _)| t.iter()).filter(|t| t.kind == tab.kind).count();
            if all - 1 < d.min_instances {
                return None;
            }
        }
        let mut rest = tabs.clone();
        rest.remove(index);
        let active = if active > index { active - 1 } else if active == index { index.min(rest.len() - 1) } else { active };
        self.replacing(path, Node::Area { tabs: rest, active, collapsed })
    }

    /// The area goes away and its neighbour takes its room. Not the last area, not a single kind's.
    pub fn close(&self, reg: &[PanelDef], path: &str) -> Option<Layout> {
        let (tabs, _, _) = self.area(path)?;
        if tabs.iter().any(|t| is_single(reg, &t.kind)) {
            return None;
        }
        // Closing the area must not leave fewer than `minInstances` of any kind it holds.
        let all: Vec<&Tab> = self.area_paths().iter().filter_map(|p| self.area(p)).flat_map(|(t, _, _)| t.iter()).collect();
        for d in reg.iter().filter(|d| d.min_instances > 0) {
            let here = tabs.iter().filter(|t| t.kind == d.kind).count();
            if here > 0 && all.iter().filter(|t| t.kind == d.kind).count() - here < d.min_instances {
                return None;
            }
        }
        self.removing(path)
    }
}
