const bcrypt = require('bcryptjs');

const password = 'Admin@123'; // The password you want to hash
const saltRounds = 10;        // Standard security level for 2026

bcrypt.hash(password, saltRounds, (err, hash) => {
    if (err) {
        console.error("Error hashing password:", err);
        return;
    }
    console.log("========================================");
    console.log("Original Password: " + password);
    console.log("Generated Hash:    " + hash);
    console.log("========================================");
    console.log("\nCopy the 'Generated Hash' into your MySQL INSERT statement.");
});
