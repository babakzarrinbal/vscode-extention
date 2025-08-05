const vscode = require("vscode");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

function findGitRoot(startPath) {
  let currentPath = startPath;
  while (currentPath && currentPath !== path.dirname(currentPath)) {
    const gitPath = path.join(currentPath, '.git');
    if (fs.existsSync(gitPath) && fs.lstatSync(gitPath).isDirectory()) {
      return currentPath;
    }
    currentPath = path.dirname(currentPath);
  }
  return null;
}


function activate(context) {
  const disposable = vscode.commands.registerCommand(
    "bztoolbox.open",
    async (arg) => {
      let fsPath;
      if (arg && arg.resourceUri && arg.resourceUri.fsPath) {
        fsPath = arg.resourceUri.fsPath;
      } else if (arg && arg.fsPath) {
        fsPath = arg.fsPath;
      } else {
        vscode.window.showErrorMessage("No file or folder selected.");
        return;
      }

      let finalCwd;
      try {
        const stat = fs.statSync(fsPath);
        if (stat.isDirectory()) {
          finalCwd = fsPath;
        } else {
          const fileDir = path.dirname(fsPath);
          finalCwd = findGitRoot(fileDir) || fileDir;
        }
        vscode.window.showInformationMessage(
          `Opening terminal at: ${finalCwd}`
        );
        const terminal = vscode.window.createTerminal();
        terminal.show();
        terminal.sendText(`cd "${finalCwd}"`);
      } catch (err) {
        vscode.window.showErrorMessage(
          `Failed to open terminal: ${err.message}`
        );
      }
    }
  );

  const compareDisposable = vscode.commands.registerCommand(
    "bztoolbox.compareFromClipboard",
    async (arg) => {
      let fsPath;
      if (arg && arg.resourceUri && arg.resourceUri.fsPath) {
        fsPath = arg.resourceUri.fsPath;
      } else if (arg && arg.fsPath) {
        fsPath = arg.fsPath;
      } else if (vscode.window.activeTextEditor) {
        fsPath = vscode.window.activeTextEditor.document.fileName;
      } else {
        vscode.window.showErrorMessage("No file selected to compare.");
        return;
      }
      const clipboardContent = await vscode.env.clipboard.readText();
      if (!clipboardContent) {
        vscode.window.showErrorMessage("Clipboard is empty.");
        return;
      }
      const tmpClipboardPath = "/tmp/vsclipboard";
      fs.writeFileSync(tmpClipboardPath, clipboardContent, "utf8");
      const leftUri = vscode.Uri.file(tmpClipboardPath);
      const rightUri = vscode.Uri.file(fsPath);
      vscode.commands.executeCommand(
        "vscode.diff",
        leftUri,
        rightUri,
        "Clipboard ↔ File"
      );
    }
  );

  const compareClipboardRightDisposable = vscode.commands.registerCommand(
    "bztoolbox.compareToClipboard",
    async (arg) => {
      let fsPath;
      if (arg && arg.resourceUri && arg.resourceUri.fsPath) {
        fsPath = arg.resourceUri.fsPath;
      } else if (arg && arg.fsPath) {
        fsPath = arg.fsPath;
      } else if (vscode.window.activeTextEditor) {
        fsPath = vscode.window.activeTextEditor.document.fileName;
      } else {
        vscode.window.showErrorMessage("No file selected to compare.");
        return;
      }
      const clipboardContent = await vscode.env.clipboard.readText();
      if (!clipboardContent) {
        vscode.window.showErrorMessage("Clipboard is empty.");
        return;
      }
      const tmpClipboardPath = "/tmp/vsclipboard";
      fs.writeFileSync(tmpClipboardPath, clipboardContent, "utf8");
      const rightUri = vscode.Uri.file(tmpClipboardPath);
      const leftUri = vscode.Uri.file(fsPath);
      vscode.commands.executeCommand(
        "vscode.diff",
        leftUri,
        rightUri,
        "File ↔ Clipboard"
      );
    }
  );

  const compareWithBranchDisposable = vscode.commands.registerCommand(
    "bztoolbox.compareWithBranch",
    async (arg) => {
      let fsPath;
      if (arg && arg.resourceUri && arg.resourceUri.fsPath) {
        fsPath = arg.resourceUri.fsPath;
      } else if (arg && arg.fsPath) {
        fsPath = arg.fsPath;
      } else if (vscode.window.activeTextEditor) {
        fsPath = vscode.window.activeTextEditor.document.fileName;
      } else {
        vscode.window.showErrorMessage("No file selected to compare.");
        return;
      }

      const branch = await vscode.window.showInputBox({
        prompt: "Enter branch name to compare with:",
      });
      if (!branch) {
        vscode.window.showErrorMessage("Branch name not provided.");
        return;
      }

      const workspaceFolder = vscode.workspace.getWorkspaceFolder(
        vscode.Uri.file(fsPath)
      );
      if (!workspaceFolder) {
        vscode.window.showErrorMessage(
          "File is not inside a workspace folder."
        );
        return;
      }

      // Find Git root (using your existing helper)
    const gitRoot = findGitRoot(fsPath);
    if (!gitRoot) {
      vscode.window.showErrorMessage("Could not find Git repository root.");
      return;
    }

    const relativePath = path.relative(gitRoot, fsPath);
      const tmpBranchPath = "/tmp/vscodeotherbranch";

      exec(
        `git show ${branch}:${relativePath}`,
        { cwd: gitRoot },
        (err, stdout, stderr) => {
          if (err) {
            vscode.window.showErrorMessage(
              `Failed to get file from branch: ${stderr || err.message}`
            );
            return;
          }

          fs.writeFileSync(tmpBranchPath, stdout, "utf8");

          const leftUri = vscode.Uri.file(tmpBranchPath);
          const rightUri = vscode.Uri.file(fsPath);
          vscode.commands.executeCommand(
            "vscode.diff",
            leftUri,
            rightUri,
            `${branch} ↔ Current`
          );
        }
      );
    }
  );
}

exports.activate = activate;
