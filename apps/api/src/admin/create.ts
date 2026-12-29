/**
 * Adds someone to the Sellora AI team, or gives them a new password when they forgot theirs.
 *   pnpm admin:create you@example.com
 *   docker compose --env-file deploy/.env -f deploy/compose.yml exec api node dist/admin/create.js you@example.com
 */
import { createInterface } from 'node:readline';
import { PrismaClient } from '@sellora/db';
import { emailSchema, newPasswordSchema } from '@sellora/shared';
import { hashPassword } from '../common/password';

function askPassword(): Promise<string> {
  const { stdin, stdout } = process;
  const rl = createInterface({ input: stdin, output: stdin.isTTY ? stdout : undefined, terminal: stdin.isTTY });
  if (stdin.isTTY) {
    stdout.write('Password (not shown while you type): ');
    (rl as unknown as { _writeToOutput: () => void })._writeToOutput = () => undefined;
  }
  return new Promise((done) =>
    rl.once('line', (line) => {
      rl.close();
      if (stdin.isTTY) stdout.write('\n');
      done(line);
    }),
  );
}

async function main() {
  const email = emailSchema.safeParse(process.argv[2] ?? '');
  if (!email.success) throw new Error('Usage: pnpm admin:create you@example.com');
  const password = newPasswordSchema.safeParse(await askPassword());
  if (!password.success) throw new Error(password.error.issues[0]!.message);
  const prisma = new PrismaClient();
  try {
    const hash = await hashPassword(password.data);
    const old = await prisma.admin.findUnique({ where: { email: email.data } });
    await prisma.admin.upsert({ where: { email: email.data }, create: { email: email.data, password: hash }, update: { password: hash, sessions: { deleteMany: {} } } });
    console.log(old ? `${email.data} has a new password and is signed out everywhere.` : `${email.data} can now sign in to the admin.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
