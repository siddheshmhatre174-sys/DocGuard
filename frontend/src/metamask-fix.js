// Add this to your main App.js or index.js to prevent MetaMask connection attempts
// This will prevent any automatic MetaMask connection attempts

// Disable automatic MetaMask connection attempts
if (typeof window !== 'undefined') {
  // Prevent MetaMask from auto-connecting
  Object.defineProperty(window, 'ethereum', {
    get() {
      return undefined;
    },
    set() {
      // Ignore attempts to set ethereum
    },
    configurable: false
  });
}