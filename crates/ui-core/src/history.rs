//! Undo history (docs/spec/operators.md section 3). The core owns order and cursor only.

#[derive(Debug, Clone, PartialEq)]
pub struct Step {
    pub label: String,
    pub group: Option<String>,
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
        self.steps.truncate(self.cursor);
        let step = Step { label: label.to_string(), group: group.map(str::to_string) };
        let merge = grouped && group.is_some() && self.steps.last().map(|s| s.group.as_deref()) == Some(group);
        if merge {
            *self.steps.last_mut().unwrap() = step;
        } else {
            self.steps.push(step);
            if self.steps.len() > self.capacity {
                self.steps.remove(0);
            }
        }
        self.cursor = self.steps.len();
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
