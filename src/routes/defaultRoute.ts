import express from "express";
import fs from "fs";
import path from "path";
import { marked } from "marked";

const router = express.Router();
const staticPath = path.join(__dirname, "../../public");
router.use("/public", express.static(staticPath));

const readmePath = path.join(__dirname, "../..", "README.md");

function readReadme(): Promise<string> {
  return new Promise((resolve, reject) => {
    fs.readFile(readmePath, "utf8", (err, data) => {
      if (err) reject(err);
      else resolve(data);
    });
  });
}

router.get("/", async (req, res) => {
  let data: string;
  try {
    data = await readReadme();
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
