import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { metaFromServer, pageWindow, paginate } from "../pagination.ts";

const rows = Array.from({ length: 52 }, (_, index) => index + 1);

describe("paginate", () => {
  it("returns the requested page with 1-based from/to", () => {
    const slice = paginate(rows, 2, 10);
    assert.deepEqual(slice.pageItems, [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    assert.equal(slice.from, 11);
    assert.equal(slice.to, 20);
    assert.equal(slice.pageCount, 6);
    assert.equal(slice.total, 52);
  });

  it("returns a short last page", () => {
    const slice = paginate(rows, 6, 10);
    assert.deepEqual(slice.pageItems, [51, 52]);
    assert.equal(slice.to, 52);
  });

  it("clamps out-of-range pages instead of returning nothing", () => {
    assert.equal(paginate(rows, 99, 10).page, 6);
    assert.equal(paginate(rows, 0, 10).page, 1);
    assert.equal(paginate(rows, -3, 10).page, 1);
    assert.equal(paginate(rows, Number.NaN, 10).page, 1);
  });

  it("handles an empty list", () => {
    const slice = paginate([], 1, 10);
    assert.deepEqual(slice.pageItems, []);
    assert.equal(slice.from, 0);
    assert.equal(slice.to, 0);
    assert.equal(slice.pageCount, 1);
  });

  it("guards against a zero or fractional page size", () => {
    assert.equal(paginate(rows, 1, 0).pageSize, 1);
    assert.equal(paginate(rows, 1, 2.7).pageSize, 2);
  });
});

describe("pageWindow", () => {
  it("shows at most three pages and follows the current page", () => {
    assert.deepEqual(pageWindow(1, 5), [1, 2, 3]);
    assert.deepEqual(pageWindow(3, 5), [2, 3, 4]);
    assert.deepEqual(pageWindow(4, 5), [3, 4, 5]);
    assert.deepEqual(pageWindow(5, 5), [3, 4, 5]);
    assert.deepEqual(pageWindow(6, 11), [5, 6, 7]);
  });

  it("shows fewer numbers when there are fewer pages", () => {
    assert.deepEqual(pageWindow(1, 2), [1, 2]);
    assert.deepEqual(pageWindow(1, 1), [1]);
    assert.deepEqual(pageWindow(1, 0), []);
  });
});

describe("metaFromServer", () => {
  it("maps the API pagination block", () => {
    assert.deepEqual(metaFromServer({ page: 2, page_size: 5, total: 12, pages: 3 }, 5), {
      page: 2,
      pageCount: 3,
      pageSize: 5,
      total: 12,
      from: 6,
      to: 10,
    });
  });

  it("is safe before the first response arrives", () => {
    assert.deepEqual(metaFromServer(undefined, 0), { page: 1, pageCount: 1, pageSize: 10, total: 0, from: 0, to: 0 });
  });
});
