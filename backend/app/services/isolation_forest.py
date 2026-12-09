"""Minimal Isolation Forest (Liu, Ting & Zhou, 2008) in pure NumPy.

Used when scikit-learn's compiled extensions can't load (e.g. locked-down
Windows hosts). Same idea: anomalies are isolated by fewer random splits, so
their average path length across random trees is short.

score(x) = 2 ** (-E[h(x)] / c(psi)), where c(n) is the average path length of
an unsuccessful BST search; scores near 1 are anomalous, ≲0.5 are normal.
"""

from __future__ import annotations

import math

import numpy as np

_EULER = 0.5772156649


def _c(n: int) -> float:
    if n <= 1:
        return 0.0
    if n == 2:
        return 1.0
    return 2.0 * (math.log(n - 1) + _EULER) - 2.0 * (n - 1) / n


class _Node:
    __slots__ = ("feature", "left", "right", "size", "split")

    def __init__(self, size: int) -> None:
        self.size = size
        self.feature = -1
        self.split = 0.0
        self.left: _Node | None = None
        self.right: _Node | None = None


def _grow(data: np.ndarray, depth: int, limit: int, rng: np.random.Generator) -> _Node:
    node = _Node(len(data))
    if depth >= limit or len(data) <= 1:
        return node
    spans = data.max(axis=0) - data.min(axis=0)
    candidates = np.flatnonzero(spans > 0)
    if candidates.size == 0:
        return node
    feature = int(rng.choice(candidates))
    low, high = data[:, feature].min(), data[:, feature].max()
    split = float(rng.uniform(low, high))
    mask = data[:, feature] < split
    node.feature, node.split = feature, split
    node.left = _grow(data[mask], depth + 1, limit, rng)
    node.right = _grow(data[~mask], depth + 1, limit, rng)
    return node


def _path(node: _Node, row: np.ndarray, depth: int = 0) -> float:
    if node.left is None or node.right is None:
        return depth + _c(node.size)
    branch = node.left if row[node.feature] < node.split else node.right
    return _path(branch, row, depth + 1)


class SimpleIsolationForest:
    def __init__(self, n_estimators: int = 150, max_samples: int = 256, random_state: int = 7) -> None:
        self.n_estimators = n_estimators
        self.max_samples = max_samples
        self.random_state = random_state
        self._trees: list[_Node] = []
        self._psi = 0

    def fit(self, data: np.ndarray) -> SimpleIsolationForest:
        rng = np.random.default_rng(self.random_state)
        rows = len(data)
        self._psi = min(self.max_samples, rows)
        limit = math.ceil(math.log2(max(self._psi, 2)))
        self._trees = []
        for _ in range(self.n_estimators):
            sample = data[rng.choice(rows, size=self._psi, replace=False)]
            self._trees.append(_grow(sample, 0, limit, rng))
        return self

    def score_samples(self, data: np.ndarray) -> np.ndarray:
        """Return anomaly scores in (0, 1]; higher = more anomalous."""
        norm = _c(self._psi) or 1.0
        depths = np.array([[_path(tree, row) for tree in self._trees] for row in data]).mean(axis=1)
        return np.power(2.0, -depths / norm)

    def predict(self, data: np.ndarray, threshold: float = 0.6) -> np.ndarray:
        return np.where(self.score_samples(data) >= threshold, -1, 1)
