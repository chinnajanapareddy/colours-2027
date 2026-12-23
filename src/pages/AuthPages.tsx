import { CameraIcon, EyeIcon, HeartIcon, TrashIcon, XIcon } from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/StatusViews";
import { STRAND } from "@/data/strands";
import { useApp } from "@/lib/appContext";
import {
  consumeGoogleRedirectIdToken,
  isFirebaseConfigured,
  signInWithGoogleIdToken,
} from "@/lib/firebase";
import { Link, navigate } from "@/lib/router";
import { deleteRemoteStory, fetchStories, timeAgo, type Story } from "@/lib/stories";
import {
  changeUserPassword,
  loginWithGoogleToken,
  loginWithMobile,
  registerWithMobile,
  requestPasswordRecovery,
  updateCurrentProfile,
} from "@/services/api/auth";
import { getUserFavourites, removeUserFavourite } from "@/services/api/food";
import { getPreferences, savePreferences } from "@/services/api/plans";

function normalizeIndianDigits(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  return digits.slice(0, 10);
}

export function LoginPage() {
  const { user, reloadUser, showToast } = useApp();
  const [mode, setMode] = useState<"signin" | "register" | "forgot">("signin");

  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [password, setPassword] = useState("");

  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user || !isFirebaseConfigured()) return;
    let active = true;
    consumeGoogleRedirectIdToken()
      .then(async (idToken) => {
        if (!idToken || !active) return;
        setGoogleBusy(true);
        await loginWithGoogleToken(idToken);
        await reloadUser();
        showToast("Signed in with Google — your saved plans are synced");
        navigate("/my-plan");
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Google sign-in failed.");
      })
      .finally(() => {
        if (active) setGoogleBusy(false);
      });
    return () => {
      active = false;
    };
  }, [user, reloadUser, showToast]);

  const handleGoogleSignIn = async () => {
    setGoogleBusy(true);
    setError(null);
    try {
      const idToken = await signInWithGoogleIdToken();
      if (!idToken) return; // Redirect flow started
      await loginWithGoogleToken(idToken);
      await reloadUser();
      showToast("Signed in with Google — your saved plans are synced");
      navigate("/my-plan");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google sign-in failed.");
    } finally {
      setGoogleBusy(false);
    }
  };

  if (user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <EmptyBlock
          title={`Signed in as ${user.full_name}`}
          body={`Role: ${user.role} · ${user.email}`}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Link to="/my-plan" className="inline-flex h-11 items-center rounded-[3px] bg-ink px-5 text-sm font-semibold text-white">
                Open My Plan
              </Link>
              <Link to="/profile" className="inline-flex h-11 items-center rounded-[3px] border border-line px-5 text-sm font-semibold text-ink">
                Profile
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfoMessage(null);

    try {
      if (mode === "forgot") {
        const cleanEmail = recoveryEmail.trim();
        if (!cleanEmail) throw new Error("Enter your registered email address.");
        const res = await requestPasswordRecovery(cleanEmail);
        setInfoMessage(res.message);
        return;
      }

      const digits = normalizeIndianDigits(mobile);
      if (!/^[6-9]\d{9}$/.test(digits)) {
        throw new Error("Enter a valid 10-digit Indian mobile number (+91).");
      }

      if (mode === "register") {
        if (password.length < 8) {
          throw new Error("Password must be at least 8 characters.");
        }
        await registerWithMobile({
          mobile: `+91${digits}`,
          password,
          fullName: fullName.trim() || undefined,
          email: recoveryEmail.trim() || undefined,
        });
        showToast("Account created — you can now save your festival plan");
      } else {
        await loginWithMobile({ mobile: `+91${digits}`, password });
        showToast("Signed in — your saved plans are synced");
      }

      await reloadUser();
      navigate("/my-plan");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <p className="text-xs font-bold uppercase tracking-widest text-art">COLOURS ’27 Account</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Sign in to Save Your Plan</h1>
      <p className="mt-2 text-sm text-mute">
        Continue with Google or sign in with your +91 mobile number and password.
      </p>

      <div className="mt-6">
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={googleBusy || busy}
          className="flex h-12 w-full items-center justify-center gap-3 rounded-[4px] border border-line bg-white px-4 text-sm font-semibold text-ink shadow-xs transition-all hover:border-ink hover:bg-mist/40 active:scale-[0.99] disabled:opacity-60"
        >
          <svg className="size-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>{googleBusy ? "Connecting to Google…" : "Continue with Google"}</span>
        </button>
      </div>

      <div className="my-5 flex items-center gap-3 text-xs font-semibold tracking-wider text-mute uppercase">
        <span className="h-px flex-1 bg-line" />
        <span>Or mobile number &amp; password</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBlock
            title={
              mode === "register"
                ? "Registration failed"
                : mode === "forgot"
                  ? "Password recovery"
                  : "Sign in failed"
            }
            message={error}
          />
        </div>
      )}
      {infoMessage && (
        <div className="mt-4 rounded-[4px] border border-sport/30 bg-sport/5 p-3.5 text-sm text-ink">
          {infoMessage}
        </div>
      )}

      <form onSubmit={submit} className="mt-4 space-y-4 rounded-[4px] border border-line bg-white p-6">
        {mode !== "forgot" ? (
          <div className="grid grid-cols-2 gap-1 rounded-[4px] border border-line bg-mist/60 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setInfoMessage(null);
              }}
              className={`h-10 rounded-[3px] text-xs font-semibold transition-colors ${
                mode === "signin" ? "bg-ink text-white" : "text-mute hover:text-ink"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
                setInfoMessage(null);
              }}
              className={`h-10 rounded-[3px] text-xs font-semibold transition-colors ${
                mode === "register" ? "bg-ink text-white" : "text-mute hover:text-ink"
              }`}
            >
              Create Account
            </button>
          </div>
        ) : (
          <div className="border-b border-line pb-3 text-xs font-semibold text-ink">
            Password Recovery
          </div>
        )}

        {mode === "forgot" ? (
          <>
            <p className="text-xs text-mute">
              Enter your registered email address (if added during sign-up or linked via Google).
            </p>
            <label className="block text-sm">
              <span className="font-semibold">Registered Email</span>
              <input
                type="email"
                required
                value={recoveryEmail}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 h-11 w-full rounded-[3px] border border-line px-3 outline-none focus:border-ink"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="h-11 w-full rounded-[3px] bg-ink font-semibold text-white hover:bg-soot disabled:opacity-45"
            >
              {busy ? "Checking…" : "Recover Account"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
                setInfoMessage(null);
              }}
              className="w-full text-center text-xs font-semibold text-mute hover:text-ink"
            >
              Back to Mobile Sign In
            </button>
          </>
        ) : (
          <>
            {mode === "register" && (
              <label className="block text-sm">
                <span className="font-semibold">Full Name (optional)</span>
                <input
                  type="text"
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className="mt-1 h-11 w-full rounded-[3px] border border-line px-3 outline-none focus:border-ink"
                />
              </label>
            )}

            <label className="block text-sm">
              <span className="font-semibold">Mobile Number</span>
              <div className="mt-1 flex h-11 overflow-hidden rounded-[3px] border border-line focus-within:border-ink">
                <span className="inline-flex shrink-0 items-center border-r border-line bg-mist px-3 text-sm font-semibold text-ink">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(normalizeIndianDigits(e.target.value))}
                  placeholder="10-digit mobile number"
                  className="h-full min-w-0 flex-1 px-3 outline-none"
                />
              </div>
            </label>

            <label className="block text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Password</span>
                {mode === "signin" && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode("forgot");
                      setError(null);
                      setInfoMessage(null);
                    }}
                    className="text-xs font-semibold text-art underline underline-offset-4"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                minLength={mode === "register" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "register" ? "Minimum 8 characters" : "Enter your password"}
                className="mt-1 h-11 w-full rounded-[3px] border border-line px-3 outline-none focus:border-ink"
              />
            </label>

            {mode === "register" && (
              <label className="block text-sm">
                <span className="font-semibold">Email for recovery (optional)</span>
                <input
                  type="email"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 h-11 w-full rounded-[3px] border border-line px-3 outline-none focus:border-ink"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={busy || googleBusy}
              className="h-11 w-full rounded-[3px] bg-ink font-semibold text-white hover:bg-soot disabled:opacity-45"
            >
              {busy ? "Please wait…" : mode === "register" ? "Register & Save Plan" : "Sign in"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}

export function ProfilePage() {
  const { user, authLoading, reloadUser, logout, showToast } = useApp();
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [diet, setDiet] = useState<"any" | "veg" | "nonveg">("any");
  const [budget, setBudget] = useState("");
  const [favourites, setFavourites] = useState<Array<{ id: string; stall_id: string | null; menu_item_id: string | null }>>([]);
  const [myPosts, setMyPosts] = useState<Story[]>([]);
  const [postsLoading, setPostsLoading] = useState(false);
  const [selectedPost, setSelectedPost] = useState<Story | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name);
    setMobile(user.mobile ?? "");
    getPreferences()
      .then((res) => {
        setDiet(res.preferences.diet);
        setBudget(res.preferences.default_budget != null ? String(res.preferences.default_budget) : "");
      })
      .catch(() => {});
    getUserFavourites()
      .then((res) => setFavourites(res.favourites))
      .catch(() => {});
    setPostsLoading(true);
    fetchStories()
      .then((list) => setMyPosts(list.filter((s) => s.mine && !s.seed)))
      .catch(() => setMyPosts([]))
      .finally(() => setPostsLoading(false));
  }, [user]);

  if (authLoading) return <div className="mx-auto max-w-4xl px-4 py-10"><LoadingBlock label="Loading profile…" rows={1} /></div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <EmptyBlock
          title="Sign in required"
          body="Sign in with Google or your +91 mobile number to view your profile and saved plans."
          action={<Link to="/login" className="inline-flex h-11 items-center rounded-[3px] bg-ink px-5 text-sm font-semibold text-white">Sign in</Link>}
        />
      </div>
    );
  }

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await updateCurrentProfile({ fullName, mobile: mobile || null });
      await savePreferences({
        diet,
        defaultBudget: budget ? Number(budget) : null,
        favouriteCategories: [],
      });
      await reloadUser();
      showToast("Profile & preferences saved");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed");
    }
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await changeUserPassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      showToast("PIN / Password updated");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Password update failed");
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6">
        <div className="flex items-center gap-4">
          {user.avatar_url ? (
            <img
              src={user.avatar_url}
              alt={user.full_name}
              className="size-16 rounded-full border border-line object-cover"
            />
          ) : (
            <div className="grid size-16 place-items-center rounded-full bg-ink text-xl font-bold text-white">
              {user.full_name[0]?.toUpperCase() || "U"}
            </div>
          )}
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-mute">Role: {user.role}</p>
            <h1 className="mt-0.5 text-3xl font-semibold md:text-4xl">{user.full_name}</h1>
            <p className="text-sm text-mute">{user.mobile || user.email}</p>
          </div>
        </div>
        <button type="button" onClick={() => void logout()} className="h-11 rounded-[3px] border border-line px-4 text-sm font-semibold hover:border-ink">
          Sign out
        </button>
      </div>

      {/* Instagram-style My Posted Photos Grid */}
      <section aria-label="My posted photos" className="mt-8 rounded-[4px] border border-line bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div>
            <h2 className="text-xl font-semibold">My Posted Photos ({myPosts.length})</h2>
            <p className="text-xs text-mute">Photos you shared to Stories in the last 24 hours.</p>
          </div>
          <Link
            to="/stories"
            className="inline-flex h-10 items-center gap-2 rounded-[3px] bg-ink px-4 text-xs font-semibold text-white hover:bg-soot"
          >
            <CameraIcon size={16} weight="bold" />
            <span>Post Photo</span>
          </Link>
        </div>

        {postsLoading ? (
          <div className="mt-4">
            <LoadingBlock label="Loading your photos…" rows={1} />
          </div>
        ) : myPosts.length === 0 ? (
          <p className="mt-4 text-sm text-mute">
            You haven&apos;t posted any photos yet. Share a festival moment in Stories and it will appear in your grid here.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-3 gap-1.5 sm:gap-2.5 md:grid-cols-4">
            {myPosts.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => setSelectedPost(post)}
                className="group relative aspect-square overflow-hidden rounded-[3px] bg-mist text-left"
              >
                {post.src ? (
                  <img
                    src={post.src}
                    alt={post.text || "Posted photo"}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div
                    className="flex h-full w-full items-center justify-center p-3 text-center text-xs font-semibold text-white"
                    style={{ background: STRAND[post.strand]?.hex ?? "#101114" }}
                  >
                    <span className="line-clamp-3">{post.text}</span>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-linear-to-t from-black/70 to-transparent px-2 py-1.5 text-[11px] font-semibold text-white opacity-95">
                  <span className="inline-flex items-center gap-1">
                    <HeartIcon size={12} weight="fill" />
                    {post.loves}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <EyeIcon size={12} weight="bold" />
                    {post.views}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {selectedPost && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Posted photo details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setSelectedPost(null)}
        >
          <div
            className="relative w-full max-w-lg overflow-hidden rounded-[4px] bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div className="text-sm">
                <p className="font-semibold text-ink">{selectedPost.name}</p>
                <p className="text-xs text-mute">{timeAgo(selectedPost.at)} ago</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPost(null)}
                aria-label="Close photo preview"
                className="grid size-9 place-items-center rounded-[3px] border border-line text-ink hover:border-ink"
              >
                <XIcon size={16} weight="bold" />
              </button>
            </div>
            {selectedPost.src && (
              <div className="max-h-[60vh] overflow-hidden bg-soot">
                <img
                  src={selectedPost.src}
                  alt={selectedPost.text || "Posted photo"}
                  className="mx-auto max-h-[60vh] w-full object-contain"
                />
              </div>
            )}
            <div className="space-y-3 p-4">
              {selectedPost.text && <p className="text-sm text-ink">{selectedPost.text}</p>}
              <div className="flex items-center justify-between text-xs text-mute">
                <div className="flex items-center gap-4 font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <HeartIcon size={14} weight="fill" />
                    {selectedPost.loves} likes
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <EyeIcon size={14} weight="bold" />
                    {selectedPost.views} views
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const target = selectedPost;
                    setMyPosts((prev) => prev.filter((p) => p.id !== target.id));
                    setSelectedPost(null);
                    try {
                      await deleteRemoteStory(target.id);
                      showToast("Your story was removed.");
                    } catch {
                      showToast("Could not delete story from server.");
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[3px] border border-music/30 px-3 py-1.5 font-semibold text-music hover:bg-music/5"
                >
                  <TrashIcon size={14} weight="bold" />
                  <span>Delete Post</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-8 md:grid-cols-2">
        <form onSubmit={saveProfile} className="space-y-4 rounded-[4px] border border-line bg-white p-6">
          <h2 className="text-xl font-semibold">Profile &amp; Food Preferences</h2>
          <label className="block text-sm">
            <span className="font-semibold">Full name</span>
            <input required minLength={2} value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 h-11 w-full rounded-[3px] border border-line px-3" />
          </label>
          <label className="block text-sm">
            <span className="font-semibold">Mobile</span>
            <input value={mobile} onChange={(e) => setMobile(e.target.value)} className="mt-1 h-11 w-full rounded-[3px] border border-line px-3" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">
              <span className="font-semibold">Diet preference</span>
              <select value={diet} onChange={(e) => setDiet(e.target.value as "any" | "veg" | "nonveg")} className="mt-1 h-11 w-full rounded-[3px] border border-line px-3">
                <option value="any">Any</option>
                <option value="veg">Vegetarian</option>
                <option value="nonveg">Non-veg</option>
              </select>
            </label>
            <label className="block text-sm">
              <span className="font-semibold">Default budget (₹)</span>
              <input type="number" min="0" value={budget} onChange={(e) => setBudget(e.target.value)} className="mt-1 h-11 w-full rounded-[3px] border border-line px-3" />
            </label>
          </div>
          <button type="submit" className="h-11 rounded-[3px] bg-ink px-5 text-sm font-semibold text-white hover:bg-soot">Save Profile</button>
        </form>

        <div className="space-y-6">
          <form onSubmit={savePassword} className="space-y-4 rounded-[4px] border border-line bg-white p-6">
            <h2 className="text-xl font-semibold">Change PIN / Password</h2>
            <label className="block text-sm">
              <span className="font-semibold">Current PIN / password</span>
              <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="mt-1 h-11 w-full rounded-[3px] border border-line px-3" />
            </label>
            <label className="block text-sm">
              <span className="font-semibold">New PIN / password (min 8 chars)</span>
              <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="mt-1 h-11 w-full rounded-[3px] border border-line px-3" />
            </label>
            <button type="submit" className="h-11 rounded-[3px] border border-line px-5 text-sm font-semibold hover:border-ink">Update PIN / Password</button>
          </form>

          <section className="rounded-[4px] border border-line bg-white p-6">
            <h2 className="text-xl font-semibold">Saved Favourites ({favourites.length})</h2>
            {favourites.length === 0 ? (
              <p className="mt-2 text-sm text-mute">No saved favourites yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line text-sm">
                {favourites.map((f) => (
                  <li key={f.id} className="flex items-center justify-between py-2.5">
                    <span>{f.menu_item_id ? `Dish: ${f.menu_item_id}` : `Stall: ${f.stall_id}`}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await removeUserFavourite(f.id);
                        setFavourites((prev) => prev.filter((x) => x.id !== f.id));
                      }}
                      className="text-xs font-semibold text-music underline"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
