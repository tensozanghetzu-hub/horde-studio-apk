'use strict';
/* Find a JDK tool (javac, java, keytool) the way build.sh does:
   JAVA_HOME, then the JDK that setup-sdk.sh installs in $HOME/.local/jdk,
   then the Linux package paths, then PATH.

   Shared by export-name-test.js and keystore-hygiene-test.js. Checking only
   PATH skipped their JDK-dependent checks on a workspace with the JDK in
   ~/.local, and a skipped check cannot fail.
   Returns the full path of the first candidate that answers, or null. */
const os = require('os');
const path = require('path');
const { execSync } = require('child_process');

function findJavaTool(name) {
  if (!name) return null;
  const bin = process.platform === 'win32' ? name + '.exe' : name;
  const cands = [];
  if (process.env.JAVA_HOME) cands.push(path.join(process.env.JAVA_HOME, 'bin', bin));
  cands.push(path.join(os.homedir(), '.local', 'jdk', 'bin', bin));
  cands.push(path.join('/usr/lib/jvm/jdk-11/bin', bin));
  cands.push(path.join('/usr/lib/jvm/default-jvm/bin', bin));
  cands.push(bin);
  for (const c of cands) {
    try {
      execSync('"' + c + '" -help', { stdio: 'ignore' });
      return c;
    } catch (e) { /* try the next candidate */ }
  }
  return null;
}

module.exports = { findJavaTool };
