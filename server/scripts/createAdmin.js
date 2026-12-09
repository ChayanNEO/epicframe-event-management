// Creates (or promotes) an admin account directly in the database.
// Not exposed over HTTP on purpose — this is the only way to produce an admin
// account, so that the public /register endpoint can never create one.
//
// Usage: npm run seed:admin -- "Full Name" admin@example.com SomeStrongPassword

require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../src/models/User');

async function main() {
  const [name, email, password] = process.argv.slice(2);
  if (!name || !email || !password) {
    console.error('Usage: npm run seed:admin -- "Full Name" admin@example.com SomeStrongPassword');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);

  const passwordHash = await bcrypt.hash(password, 10);
  const existing = await User.findOne({ email: email.toLowerCase() });

  if (existing) {
    existing.role = 'admin';
    existing.isActive = true;
    existing.passwordHash = passwordHash;
    await existing.save();
    console.log(`Updated existing user "${email}" to role "admin".`);
  } else {
    await User.create({ name, email, passwordHash, role: 'admin' });
    console.log(`Created new admin user "${email}".`);
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
