import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Prisma, type User } from '@sellora/db';
import type { Contact, Language } from '@sellora/shared';
import { CodesService } from '../codes/codes.service';
import { randomToken, sha256 } from '../common/crypto';
import { OTP_TTL_MINUTES, SESSION_DAYS } from '../config';
import { PrismaService } from '../prisma/prisma.service';

const wrongCode = () => new UnauthorizedException({ error: 'invalid_code', message: 'That code is wrong or has expired.' });

const alreadySet = () => new ConflictException({ error: 'contact_set', message: 'Your account already has one.' });

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodesService,
  ) {}

  /** Sends a 6-digit login code. */
  async requestOtp(contact: Contact, language?: Language): Promise<{ expiresInSeconds: number }> {
    await this.codes.send(
      { ...contact, purpose: 'login' },
      { text: (code) => `Your Sellora AI code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes.`, language },
    );
    return { expiresInSeconds: OTP_TTL_MINUTES * 60 };
  }

  /** Checks the code, creates the user on first login, and starts a session. */
  async verifyOtp(
    contact: Contact,
    code: string,
    userAgent?: string,
  ): Promise<{ user: User; token: string; isNewUser: boolean }> {
    const codeId = await this.codes.check({ ...contact, purpose: 'login' }, code);
    if (!codeId) throw wrongCode();

    const token = randomToken();
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.codes.consume(tx, codeId))) throw wrongCode();
      const existing = await tx.user.findUnique({ where: contact });
      const user = existing ?? (await tx.user.create({ data: contact }));
      await tx.session.create({
        data: {
          userId: user.id,
          tokenHash: sha256(token),
          userAgent: userAgent?.slice(0, 255),
          expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60_000),
        },
      });
      return { user, token, isNewUser: !existing };
    });
  }

  /** Sends a code to a phone or email that someone signed in wants to add to their account. */
  async requestContact(user: User, contact: Contact): Promise<{ expiresInSeconds: number }> {
    this.requireRoom(user, contact);
    await this.codes.send(
      { ...contact, purpose: 'contact' },
      {
        text: (code) => `${code} is your code to add this number to a Sellora AI account. It expires in ${OTP_TTL_MINUTES} minutes. If you didn't ask for it, don't share it with anyone.`,
        language: user.language,
      },
    );
    return { expiresInSeconds: OTP_TTL_MINUTES * 60 };
  }

  /** From now on they can sign in with it too. Whether someone else has it is only said to people who can read its codes. */
  async addContact(user: User, contact: Contact, code: string): Promise<User> {
    this.requireRoom(user, contact);
    const codeId = await this.codes.check({ ...contact, purpose: 'contact' }, code);
    if (!codeId) throw wrongCode();
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (!(await this.codes.consume(tx, codeId))) throw wrongCode();
        const { count } = await tx.user.updateMany({ where: { id: user.id, ...(contact.phone ? { phone: null } : { email: null }) }, data: contact });
        if (!count) throw alreadySet();
        return tx.user.findUniqueOrThrow({ where: { id: user.id } });
      });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError) || e.code !== 'P2002') throw e;
      throw new ConflictException({ error: 'contact_taken', message: contact.phone ? 'Another account already uses this number.' : 'Another account already uses this email.' });
    }
  }

  /** Adding only. Replacing the one they have would let someone at an open browser take the account over. */
  private requireRoom(user: User, contact: Contact) {
    if (contact.phone ? user.phone : user.email) throw alreadySet();
  }

  async userForToken(token: string | undefined): Promise<User | null> {
    if (!token) return null;
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: true },
    });
    if (!session || session.expiresAt < new Date()) return null;
    return session.user;
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    await this.prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  }
}
