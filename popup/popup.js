document.getElementById("loginButton").addEventListener("click", async () => {
  chrome.runtime.sendMessage({ command: "startAuth" });
});
