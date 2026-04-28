// Generates a VAPID keypair for web push.
// Run: npm run generate-vapid
import webpush from "web-push";

const keys = webpush.generateVAPIDKeys();
console.log("\nAdd these to your .env.local and Vercel project env vars:\n");
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log(`VAPID_SUBJECT=mailto:you@example.com\n`);
