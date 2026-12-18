import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { bootstrapSchema } from "@naptime/shared";
import { z } from "zod";
import { Brand } from "../../components/Brand";
import { Fingerprint } from "lucide-react";
import { api, send, queryClient } from "../../lib/api";
import { authClient } from "../../lib/auth";
import { Button } from "../../components/ui/button";
import { Field, Input, ErrorState } from "../../components/ui/primitives";
type Enrolment = { context: string; name: string; email: string };
export function Access() {
  const status = useQuery({
    queryKey: ["access-status"],
    queryFn: () =>
      api<{ bootstrapAvailable: boolean; bootstrapConfigured: boolean }>(
        "/access/status",
      ),
  });
  const [setup, setSetup] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const [token] = useState(() =>
    location.pathname === "/admin/enrol" ? location.hash.slice(1) : "",
  );
  const started = useRef(false);
  const form = useForm<z.infer<typeof bootstrapSchema>>({
    resolver: zodResolver(bootstrapSchema),
  });
  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    history.replaceState(null, "", "/admin/enrol");
    setBusy(true);
    void send<Enrolment>("/access/exchange", { token })
      .then(setEnrolment)
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false));
  }, [token]);
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function registered(data: Enrolment) {
    setEnrolment(data);
    const result = await authClient.passkey.addPasskey({
      name: "Primary passkey",
      context: data.context,
      createSession: true,
    });
    if (result.error)
      throw new Error(
        result.error.message ?? "Passkey setup was cancelled. Try again.",
      );
    history.replaceState(null, "", "/admin/");
    await queryClient.invalidateQueries({ queryKey: ["me"] });
  }
  return (
    <main className="grid min-h-dvh place-items-center bg-[#f6f3fb] p-4 sm:p-8">
      <div className="grid w-full max-w-[1020px] overflow-hidden rounded-[28px] border border-[#e9e4ee] bg-white shadow-[0_18px_75px_#59427212] md:grid-cols-[1fr_1fr]">
        <section
          className="relative flex items-center justify-center overflow-hidden bg-[#e6ddf9] md:min-h-[590px]"
          aria-hidden="true"
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_30%,#f9efe7_0%,transparent_70%)]" />
          <img
            src="/admin/branding/studio.svg"
            alt=""
            className="relative h-40 max-w-[95%] sm:h-52 md:h-auto md:w-[95%]"
          />
        </section>
        <section className="flex items-center justify-center px-6 py-8 sm:p-10 lg:p-16">
          <div className="w-full max-w-sm space-y-5">
            <div className="mb-7 md:mb-12">
              <Brand />
            </div>
            <h1 className="text-[34px] leading-[1.1] tracking-tight">
              {enrolment
                ? "Create your passkey"
                : setup
                  ? "Set up your studio"
                  : "Order studio"}
            </h1>
            {error && <ErrorState error={new Error(error)} />}{" "}
            {status.error && (
              <ErrorState
                error={status.error}
                retry={() => void status.refetch()}
              />
            )}{" "}
            {enrolment ? (
              <>
                <p className="text-sm text-stone-600">
                  Create a passkey for {enrolment.name} ({enrolment.email}).
                  Your browser will help you save it on a device or password
                  manager.
                </p>
                <Button
                  className="w-full min-h-12"
                  disabled={busy}
                  onClick={() => void run(() => registered(enrolment))}
                >
                  <Fingerprint size={18} />
                  Create passkey
                </Button>
              </>
            ) : setup ? (
              <form
                className="space-y-4"
                onSubmit={form.handleSubmit((v) =>
                  run(async () =>
                    registered(await send("/access/bootstrap", v)),
                  ),
                )}
              >
                <Field
                  label="Your name"
                  error={form.formState.errors.name?.message}
                >
                  <Input autoComplete="name" {...form.register("name")} />
                </Field>
                <Field
                  label="Email"
                  error={form.formState.errors.email?.message}
                >
                  <Input
                    type="email"
                    autoComplete="email"
                    {...form.register("email")}
                  />
                </Field>
                <Field
                  label="Setup token"
                  hint="Use FIRST_USER_TOKEN from your local .env file. It is only needed once."
                  error={form.formState.errors.token?.message}
                >
                  <Input
                    type="password"
                    autoComplete="off"
                    {...form.register("token")}
                  />
                </Field>
                <Button disabled={busy} className="w-full min-h-12">
                  Continue with a passkey
                </Button>
              </form>
            ) : (
              <>
                <p className="text-sm text-stone-600">
                  Sign in to manage your print orders, customer details and
                  photos.
                </p>
                <Button
                  disabled={busy}
                  className="w-full min-h-12"
                  onClick={() =>
                    void run(async () => {
                      const r = await authClient.signIn.passkey();
                      if (r.error)
                        throw new Error(
                          r.error.message ?? "Sign in was cancelled.",
                        );
                      await queryClient.invalidateQueries({ queryKey: ["me"] });
                    })
                  }
                >
                  <Fingerprint size={18} />
                  Sign in with a passkey
                </Button>
                {status.data?.bootstrapAvailable && (
                  <Button
                    variant="outline"
                    className="w-full min-h-12"
                    disabled={!status.data.bootstrapConfigured}
                    onClick={() => setSetup(true)}
                  >
                    Set up the first administrator
                  </Button>
                )}
                {!status.data?.bootstrapAvailable && (
                  <p className="text-xs leading-relaxed text-stone-500">
                    Joining the studio? Open your invitation link to create a
                    passkey on this device.
                  </p>
                )}
              </>
            )}
            {(setup || enrolment) && (
              <a
                href="/admin/"
                className="block text-center text-sm text-[#6950ac] underline underline-offset-4"
              >
                Back to sign in
              </a>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
