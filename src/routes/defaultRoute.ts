import express from "express";
import fs from "fs";
import path from "path";
import { marked } from "marked";

const router = express.Router();
const staticPath = path.join(__dirname, "../../public");
router.use("/public", express.static(staticPath));

// Project root has both `Readme.md` (challenge brief + implementation notes)
// and `README.md` (upstream "fork the project" boilerplate). We prefer the
// lowercase file because that's where the substantive content lives. On a
// case-insensitive filesystem (macOS) either name resolves to the same
// inode, so this is a no-op there; on Linux (codesandbox) it picks the
// right file.
const readmeCandidates = [
  path.join(__dirname, "../..", "Readme.md"),
  path.join(__dirname, "../..", "README.md"),
];

function readFirstAvailable(
  candidates: string[],
): Promise<string> {
  return new Promise((resolve, reject) => {
    const tryNext = (idx: number): void => {
      if (idx >= candidates.length) {
        reject(new Error("No README candidate could be read"));
        return;
      }
      fs.readFile(candidates[idx], "utf8", (err, data) => {
        if (err) {
          tryNext(idx + 1);
          return;
        }
        resolve(data);
      });
    };
    tryNext(0);
  });
}

router.get("/", async (req, res) => {
  let data: string;
  try {
    data = await readFirstAvailable(readmeCandidates);
  } catch (err) {
    console.error("Error reading README.md:", err);
    res.status(500).send("Error loading README.md");
    return;
  }

  const htmlContent = marked(data);

  const styledHtml = `
    <html>
    <head>
      <style>
        body {
          background-color: #1a1a1a;
          color: #ffffff;
          font-family: Arial, sans-serif;
          margin: 0;
          padding: 0;
          line-height: 1.6;
        }
        a { color: #1e90ff; text-decoration: none; }
        a:hover { text-decoration: underline; }
        img { max-width: 100%; height: auto; display: block; margin: 20px auto; }
        pre {
          background-color: #1e1e1e;
          color: #dcdcdc;
          padding: 10px;
          border-radius: 5px;
          overflow-x: auto;
        }
        code {
          background-color: #1e1e1e;
          color: #dcdcdc;
          padding: 2px 4px;
          border-radius: 3px;
        }
        h1, h2, h3, h4, h5, h6 { color: #ffcc00; }
        blockquote {
          color: #cccccc;
          border-left: 4px solid #ffcc00;
          padding-left: 10px;
          margin-left: 0;
          font-style: italic;
        }
      </style>
    </head>
    <body>
      ${htmlContent}
    </body>
    </html>
  `;

  res.setHeader("Content-Type", "text/html");
  res.send(styledHtml);
});

export default router;
