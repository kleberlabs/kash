import crypto from "crypto";

const MAGIC = Buffer.from("KASHENC1", "utf8"); // 8 bytes
const SALT_LEN = 16;
const IV_LEN = 12;
const TAG_LEN = 16;
const KEY_LEN = 32; // AES-256
const MIN_LEN = MAGIC.length + SALT_LEN + IV_LEN + TAG_LEN + 1;

export function encryptBackupBuffer(plain: Buffer, password: string): Buffer {
  if (!password || password.length < 6) {
    throw new Error("A senha precisa ter pelo menos 6 caracteres.");
  }
  const salt = crypto.randomBytes(SALT_LEN);
  const iv = crypto.randomBytes(IV_LEN);
  const key = crypto.scryptSync(password, salt, KEY_LEN);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([MAGIC, salt, iv, authTag, encrypted]);
}

export function decryptBackupBuffer(encrypted: Buffer, password: string): Buffer {
  if (!password) {
    throw new Error("Informe a senha do backup.");
  }
  if (!encrypted || encrypted.length < MIN_LEN) {
    throw new Error("Senha incorreta ou arquivo corrompido.");
  }
  const magic = encrypted.subarray(0, MAGIC.length);
  if (!magic.equals(MAGIC)) {
    throw new Error("Arquivo inválido: não é um backup criptografado do Kash.");
  }
  let offset = MAGIC.length;
  const salt = encrypted.subarray(offset, offset + SALT_LEN);
  offset += SALT_LEN;
  const iv = encrypted.subarray(offset, offset + IV_LEN);
  offset += IV_LEN;
  const authTag = encrypted.subarray(offset, offset + TAG_LEN);
  offset += TAG_LEN;
  const ciphertext = encrypted.subarray(offset);

  try {
    const key = crypto.scryptSync(password, salt, KEY_LEN);
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new Error("Senha incorreta ou arquivo corrompido.");
  }
}
