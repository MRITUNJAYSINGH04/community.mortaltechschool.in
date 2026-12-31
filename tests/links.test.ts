import assert from "node:assert/strict";
import test from "node:test";
import { parseDrive, parseYouTube } from "../lib/links.ts";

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
