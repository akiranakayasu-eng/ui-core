//! Undo history (docs/spec/operators.md section 3). The core owns order and cursor only.

#[derive(Debug, Clone, PartialEq)]
pub struct Step {
    pub label: String,
    pub group: Option<String>,
    /// Who can undo/redo this step (an id the host chooses, e.g. a document). The core only carries it.
    pub owner: Option<String>,
}

#[derive(Debug, Clone)]
pub struct History {
    capacity: usize,
    steps: Vec<Step>,
    cursor: usize,
}

impl History {
    pub fn new(capacity: usize) -> Self {
        History { capacity: capacity.max(1), steps: Vec::new(), cursor: 0 }
    }
    pub fn steps(&self) -> &[Step] {
        &self.steps
    }
    pub fn cursor(&self) -> usize {
        self.cursor
    }
    pub fn can_undo(&self) -> bool {
        self.cursor > 0
    }
    pub fn can_redo(&self) -> bool {
        self.cursor < self.steps.len()
    }

    /// Drops redoable steps, then appends. With `grouped`, a previous step of the same group is replaced.
    pub fn push(&mut self, label: &str, group: Option<&str>, grouped: bool) {
        self.push_owned(None, label, group, grouped);
    }

    /// Like `push`, with an owner. Returns every step the history no longer holds (redoable steps cut off,
    /// a grouped step that was replaced, the oldest step over capacity): the host tells each owner so it can free what it kept.
    /// A grouped step is merged only into a previous step of the same group and owner.
    pub fn push_owned(&mut self, owner: Option<&str>, label: &str, group: Option<&str>, grouped: bool) -> Vec<Step> {
        let mut dropped: Vec<Step> = self.steps.split_off(self.cursor);
        let step = Step { label: label.to_string(), group: group.map(str::to_string), owner: owner.map(str::to_string) };
        let merge = grouped
            && group.is_some()
            && self.steps.last().is_some_and(|s| s.group.as_deref() == group && s.owner.as_deref() == owner);
        if merge {
            let old = std::mem::replace(self.steps.last_mut().unwrap(), step);
            dropped.push(old);
        } else {
            self.steps.push(step);
            if self.steps.len() > self.capacity {
                dropped.push(self.steps.remove(0));
            }
        }
        self.cursor = self.steps.len();
        dropped
    }

    /// The owner could not undo the step `undo` just returned: forget that step (and everything older cannot
    /// be reached through it, so only that one step goes). Returns it.
    pub fn fail_undo(&mut self) -> Option<Step> {
        if self.cursor < self.steps.len() {
            Some(self.steps.remove(self.cursor))
        } else {
            None
        }
    }

    /// The owner could not redo the step `redo` just returned: forget it and move back.
    pub fn fail_redo(&mut self) -> Option<Step> {
        if self.cursor == 0 {
            return None;
        }
        self.cursor -= 1;
        Some(self.steps.remove(self.cursor))
    }

    /// Removes every step of `owner` (the owner was closed or reopened). Returns them.
    pub fn remove_owner(&mut self, owner: &str) -> Vec<Step> {
        let mut gone = Vec::new();
        let mut kept = Vec::new();
        let mut cursor = 0;
        for (i, st) in std::mem::take(&mut self.steps).into_iter().enumerate() {
            if st.owner.as_deref() == Some(owner) {
                gone.push(st);
            } else {
                if i < self.cursor {
                    cursor += 1;
                }
                kept.push(st);
            }
        }
        self.steps = kept;
        self.cursor = cursor;
        gone
    }

    /// Moves back one step; returns the step to be undone (None at the start).
    pub fn undo(&mut self) -> Option<&Step> {
        if self.cursor == 0 {
            return None;
        }
        self.cursor -= 1;
        self.steps.get(self.cursor)
    }

    /// Moves forward one step; returns the step to be redone (None at the end).
    pub fn redo(&mut self) -> Option<&Step> {
        if self.cursor >= self.steps.len() {
            return None;
        }
        self.cursor += 1;
        self.steps.get(self.cursor - 1)
    }

    pub fn clear(&mut self) {
        self.steps.clear();
        self.cursor = 0;
    }
}
