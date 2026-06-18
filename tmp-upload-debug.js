const fs = require("fs");
const path = require("path");
const filePath = path.join(__dirname, "tmp-test.png");
fs.writeFileSync(
  filePath,
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=",
    "base64",
  ),
);
(async () => {
  try {
    const login = await fetch("http://127.0.0.1:3000/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: "@jojez057" }),
    });
    console.log("login status", login.status);
    const loginBody = await login.text();
    console.log("login body", loginBody);
    const parsed = JSON.parse(loginBody);
    const token = parsed.token;
    if (!token) {
      console.error("No token received");
      return;
    }
    const form = new FormData();
    form.append("image", fs.createReadStream(filePath));
    const upload = await fetch("http://127.0.0.1:3000/api/gallery", {
      method: "POST",
      body: form,
      headers: { Authorization: "Bearer " + token },
    });
    console.log("upload status", upload.status);
    console.log("upload text", await upload.text());
  } catch (err) {
    console.error(err);
  } finally {
    fs.unlinkSync(filePath);
  }
})();
