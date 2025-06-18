document.getElementById("loginButton").addEventListener("click", () => {
  chrome.runtime.sendMessage({ command: "startAuth" });
});
