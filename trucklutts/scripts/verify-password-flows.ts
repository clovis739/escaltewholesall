/** Verify real password actions against a temporary account, intercepting every outbound email. */
import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { createRequire } from "node:module";
import bcrypt from "bcryptjs";

async function main() {
  // Provide request stores for Next's headers/cookies outside the HTTP server (test process only).
  Object.assign(globalThis, { AsyncLocalStorage });
  const require = createRequire(import.meta.url);
  // Next's bundler selects this server entry; Node's standalone runner needs the same mapping.
  require.cache[require.resolve("next/navigation")] = {
    exports: require("next/dist/client/components/navigation.react-server.js"),
  } as NodeModule;
  const {
    workAsyncStorage,
  } = require("next/dist/server/app-render/work-async-storage.external.js");
  const {
    workUnitAsyncStorage,
  } = require("next/dist/server/app-render/work-unit-async-storage.external.js");
  const { RequestCookies } = require("next/dist/compiled/@edge-runtime/cookies");
  const { db } = await import("../lib/db");
  const actions = await import("../app/actions/account");
  const { login } = await import("../app/actions/auth");
  const { getSession } = await import("../lib/auth");
  const { signSession, SESSION_COOKIE, verifySession } = await import("../lib/session");
  const { resetTokenDigest, createResetToken, passwordVersionKey, passwordError } =
    await import("../lib/password-security");
  const actualFetch = globalThis.fetch;
  const captured: { to: string[]; text: string; html: string; subject: string }[] = [];
  process.env.RESEND_API_KEY = "re_intercepted_password_test";
  process.env.EMAIL_FROM = "Escalate <orders@example.invalid>";
  process.env.EMAIL_TO = "sales@example.invalid";
  process.env.APP_URL = "https://example.invalid";
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), "https://api.resend.com/emails");
    captured.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ id: "intercepted-password-mail" }), { status: 200 });
  };
  let userId = "";
  let requests = 0;
  const jar = () => new RequestCookies(new Headers());
  const run = <T>(job: () => Promise<T>, cookies = jar(), lang = "en"): Promise<T> =>
    workAsyncStorage.run({ route: "/account/security" }, () =>
      workUnitAsyncStorage.run(
        {
          type: "request",
          phase: "action",
          cookies,
          userspaceMutableCookies: cookies,
          mutableCookies: cookies,
          headers: new Headers({
            "x-forwarded-for": `password-test-${Date.now()}-${requests++}`,
            "x-locale": lang,
          }),
        },
        job,
      ),
    );
  const form = (data: Record<string, string>) => {
    const result = new FormData();
    for (const [key, value] of Object.entries(data)) result.set(key, value);
    return result;
  };
  const expectRedirect = async (job: () => Promise<unknown>) => {
    let redirected = false;
    try {
      await job();
    } catch (error) {
      assert(String(error).includes("NEXT_REDIRECT"));
      redirected = true;
    }
    assert(redirected, "Successful password operation must redirect");
  };
  try {
    const original = "Original-password-123";
    const next = "Reset-password-456";
    const final = "Changed-password-789";
    const user = await db.user.create({
      data: {
        name: "Password Flow Check",
        email: `password-check-${Date.now()}@example.invalid`,
        passwordHash: await bcrypt.hash(original, 10),
      },
    });
    userId = user.id;
    const oldJar = jar();
    oldJar.set(SESSION_COOKIE, await signSession({ userId, name: user.name, role: user.role }));
    assert(await run(getSession, oldJar));
    const unknown = await run(() =>
      actions.requestPasswordReset(
        undefined,
        form({ email: "unknown-password-test@example.invalid" }),
      ),
    );
    const requested = await run(
      () => actions.requestPasswordReset(undefined, form({ email: user.email })),
      jar(),
      "es",
    );
    assert.equal(unknown?.ok, requested?.ok, "Do not disclose registered emails");
    assert.equal(captured.length, 1);
    const rawToken = captured[0].text.match(/\/es\/reset-password\/([a-f0-9]{64})/)?.[1];
    assert(rawToken, "Spanish reset email must contain the correct localized route");
    assert(captured[0].html.includes('lang="es"'));
    const saved = await db.passwordReset.findUniqueOrThrow({
      where: { token: resetTokenDigest(rawToken) },
    });
    assert.notEqual(saved.token, rawToken);
    assert(Math.abs(saved.expiresAt.getTime() - Date.now() - 3600000) < 30000);
    const expired = createResetToken();
    await db.passwordReset.create({
      data: { token: expired.digest, userId, expiresAt: new Date(Date.now() - 1000) },
    });
    const submit = (token: string, password = next, confirmation = password) =>
      run(() => actions.resetPassword(undefined, form({ token, password, confirmation })));
    assert((await submit(expired.token))?.error);
    assert((await submit(rawToken, next, "different"))?.error);
    assert((await submit(rawToken, "short"))?.error);
    assert(passwordError("x".repeat(73), "x".repeat(73)));
    assert(passwordError("\u00e9".repeat(40), "\u00e9".repeat(40)));
    assert(!(await db.passwordReset.findUniqueOrThrow({ where: { token: saved.token } })).usedAt);
    await expectRedirect(() => submit(rawToken));
    assert(
      await bcrypt.compare(
        next,
        (await db.user.findUniqueOrThrow({ where: { id: userId } })).passwordHash,
      ),
    );
    assert((await submit(rawToken))?.error, "Used reset token must fail");
    assert.equal(await run(getSession, oldJar), null, "Reset must revoke the earlier session");
    assert.equal(await db.passwordReset.count({ where: { userId, usedAt: null } }), 0);
    assert(captured.some((m) => m.subject.includes("password has been updated")));
    assert(!captured.some((m) => m.text.includes(next) || m.html.includes(next)));

    const signedIn = jar();
    assert(
      (await run(() => login(undefined, form({ email: user.email, password: original })), signedIn))
        ?.error,
    );
    await expectRedirect(() =>
      run(
        () =>
          login(undefined, form({ email: user.email, password: next, next: "/account/security" })),
        signedIn,
      ),
    );
    assert(await run(getSession, signedIn), "New password must sign in");
    const staleSession = jar();
    staleSession.set(SESSION_COOKIE, signedIn.get(SESSION_COOKIE)!.value);
    const outstanding = createResetToken();
    await db.passwordReset.create({
      data: { token: outstanding.digest, userId, expiresAt: new Date(Date.now() + 3600000) },
    });
    const change = (current: string, confirmation = final) =>
      run(
        () => actions.changePassword(undefined, form({ current, password: final, confirmation })),
        signedIn,
      );
    assert((await change("wrong-password"))?.error);
    assert((await change(next, "different"))?.error);
    assert((await change(next))?.ok);
    assert(await run(getSession, signedIn), "Changing browser keeps its refreshed session");
    assert.equal(
      await run(getSession, staleSession),
      null,
      "Other browser session must be revoked",
    );
    assert(await verifySession(signedIn.get(SESSION_COOKIE)!.value));
    assert(
      (await submit(outstanding.token))?.error,
      "Password change invalidates outstanding reset links",
    );
    assert(
      await bcrypt.compare(
        final,
        (await db.user.findUniqueOrThrow({ where: { id: userId } })).passwordHash,
      ),
    );

    const concurrent = createResetToken();
    await db.passwordReset.create({
      data: { token: concurrent.digest, userId, expiresAt: new Date(Date.now() + 3600000) },
    });
    const attempts = await Promise.allSettled([
      submit(concurrent.token, "Concurrent-password-A"),
      submit(concurrent.token, "Concurrent-password-B"),
    ]);
    assert.equal(
      attempts.filter((r) => r.status === "rejected" && String(r.reason).includes("NEXT_REDIRECT"))
        .length,
      1,
      "Exactly one simultaneous reset may succeed",
    );
    assert.equal(
      attempts.filter((r) => r.status === "fulfilled" && r.value?.error).length,
      1,
      "The other simultaneous reset must fail gracefully",
    );
    console.log(
      "Passed forgot/reset/change password actions, localized email, hashed one-hour links, validation, single-use/concurrent reset, login, notifications and session revocation. All emails intercepted.",
    );
  } finally {
    globalThis.fetch = actualFetch;
    if (userId) {
      await db.siteSetting.deleteMany({
        where: { key: { in: [passwordVersionKey(userId), `pref.locale.${userId}`] } },
      });
      await db.user.delete({ where: { id: userId } });
    }
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
