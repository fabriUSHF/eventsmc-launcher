import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const uid = process.argv[2];
if (!uid) {
  console.error("Uso: npm run set-admin -- <Firebase Auth UID>");
  process.exitCode = 1;
} else {
  initializeApp({ credential: applicationDefault() });
  const user = await getAuth().getUser(uid);
  await getAuth().setCustomUserClaims(uid, { ...user.customClaims, admin: true });
  console.log(`Permiso de administrador asignado al UID ${uid}.`);
}
