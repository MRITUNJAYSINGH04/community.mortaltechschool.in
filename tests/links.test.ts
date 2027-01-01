/* Links that admins paste. */
import assert from "node:assert/strict";
import test from "node:test";
import { parseDrive, parseVideo, parseWeb, parseYouTube, videoLink } from "../lib/links.ts";

test("YouTube links in every common shape", () => {
  const id = "dQw4w9WgXcQ";
  for (const link of [id, ` ${id} `, `https://www.youtube.com/watch?v=${id}&t=42s`, `youtube.com/watch?list=PL1&v=${id}`, `https://youtu.be/${id}?si=abc`, `https://m.youtube.com/watch?v=${id}`,
    `https://www.youtube.com/embed/${id}?rel=0`, `https://www.youtube-nocookie.com/embed/${id}`, `https://youtube.com/shorts/${id}`, `https://www.youtube.com/live/${id}`]) assert.equal(parseYouTube(link), id, link);
  for (const bad of ["", "hello", "https://vimeo.com/123", `https://evil.com/watch?v=${id}`, `https://youtube.com.evil.com/watch?v=${id}`, "https://youtu.be/short", `javascript:alert("${id}")`, "https://www.youtube.com/playlist?list=PL123"]) assert.equal(parseYouTube(bad), null, bad);
});

test("Google Drive links in every common shape", () => {
  const id = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";
  for (const link of [id, `https://drive.google.com/file/d/${id}/view?usp=sharing`, `https://drive.google.com/open?id=${id}`, `https://drive.google.com/uc?export=download&id=${id}`,
    `https://docs.google.com/document/d/${id}/edit`, `https://docs.google.com/spreadsheets/d/${id}/edit#gid=0`]) assert.equal(parseDrive(link), id, link);
  for (const bad of ["", `https://drive.google.com/drive/folders/${id}`, `https://evil.com/file/d/${id}`, `https://drive.google.com/file/d/../../${id}`.replace(id, "x"), "http://169.254.169.254/latest"]) assert.equal(parseDrive(bad), null, bad);
});

test("lesson videos from each supported place, and back to a link", () => {
  const drive = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";
  const cases = { "https://youtu.be/dQw4w9WgXcQ": "dQw4w9WgXcQ", "https://vimeo.com/76979871": "vimeo:76979871", "https://vimeo.com/76979871/abc123def4": "vimeo:76979871:abc123def4",
    "https://player.vimeo.com/video/76979871?h=abc123def4": "vimeo:76979871:abc123def4", [`https://drive.google.com/file/d/${drive}/view`]: `drive:${drive}`, "https://cdn.example.com/a/b.mp4?x=1": "mp4:https://cdn.example.com/a/b.mp4?x=1" };
  for (const [link, stored] of Object.entries(cases)) {
    assert.equal(parseVideo(link), stored, link);
    assert.equal(parseVideo(stored), stored, "a saved video can be saved again");
    assert.equal(parseVideo(videoLink(stored)), stored);
  }
  for (const bad of ["", "https://example.com/page", "http://cdn.example.com/a.mp4", "mp4:javascript:alert(1)", "vimeo:1/../2", `https://drive.google.com/drive/folders/${drive}`]) assert.equal(parseVideo(bad), null, bad);
  assert.deepEqual([parseWeb("https://lab.example"), parseWeb("http://lab.example"), parseWeb("javascript:alert(1)")], ["https://lab.example/", null, null]);
});
