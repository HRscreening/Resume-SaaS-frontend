import TalentStartPage from "@/modules/talent-search/routes/TalentStartPage";
import JdPage from "@/modules/talent-search/routes/JdPage";
import ProcessingPage from "@/modules/talent-search/routes/ProcessingPage";
import CandidatesPage from "@/modules/talent-search/routes/CandidatesPage";
import PoolPage from "@/modules/talent-search/routes/PoolPage";
import QualityPage from "@/modules/talent-search/routes/QualityPage";
import {
  createRouter,
  createRootRoute,
  createRoute,
  RouterProvider,
  redirect,
  Outlet,
  stripSearchParams,
  parseSearchWith,
  stringifySearchWith,
  lazyRouteComponent,
} from "@tanstack/react-router";
import qs from 'query-string'

import { AuthGuard } from "@/components/AuthGuard";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileNav } from "@/components/layout/MobileNav";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";
import { queryClient } from "@/lib/queryClient";
import {
  getScreening, getResumeDetailFull,
} from "@/lib/api";
import { queryKeys } from "@/lib/queryKeys";

// ─── Eager imports (small pages — no spinner flash) ─────────
// import Landing from "@/routes/Landing";
import Login from "@/routes/Login";
import Signup from "@/routes/Signup";
import ForgotPassword from "@/routes/ForgotPassword";
import ResetPassword from "@/routes/ResetPassword";
import AuthCallback from "@/routes/AuthCallback";
import Onboarding from "@/routes/Onboarding";
import Terms from "@/routes/Terms";
import Privacy from "@/routes/Privacy";
import InterviewJoin from "@/routes/interview/InterviewJoin";
import Dashboard from "@/routes/Dashboard";
import Screenings from "@/modules/screening/routes/Screenings";
import Settings from "@/routes/Settings";
import Profile from "@/routes/Profile";
import Usage from "@/routes/Usage";
import ChangePassword from "@/routes/ChangePassword";
import NewScreening from "@/routes/NewScreening";
import NotFound from "@/routes/NotFound";

// Candidates
// import Candidates from "@/routes/Candidates";
import Candidates from "@/routes/NewCandidatePage";




// ─── Eager imports — these are the most-visited pages, no lazy delay ──
// import ScreeningDetail from "@/routes/ScreeningDetail"; // Old one
import ScreeningDetail from "@/modules/screening/routes/screening"; // New one
import { Sections, sectionTabs } from "@/modules/screening/routes/screening";
import { searchSchema, screeningsSearchSchema, screeningDetailsSearchSchema } from "@/modules/screening/types/searchSchema"; // New one

import ResumeDetail from "@/routes/ResumeDetail";
import EditRubric from "@/modules/screening/routes/EditRubric";
import InterviewConfigPage from "@/modules/screening/routes/InterviewConfig";
import RoundAuthoring from "@/modules/screening/routes/RoundAuthoring";
import VoiceConfigPage from "@/routes/VoiceConfig";
import VoiceCalls from "@/routes/VoiceCalls";
import TranscriptPage from "@/routes/TranscriptPage";



// 
import UgradePlan from "@/modules/billing/routes/ugradePlan";
import Checkout from "@/modules/billing/routes/Checkout";
import ContactUs from "@/routes/ContactUs";

// ─── Layouts ────────────────────────────────────────────────

function RootLayout() {
  return <Outlet />;
}

function AppLayout({ isSidebarRequired = true }: { isSidebarRequired?: boolean }) {
  return (
    <AuthGuard>
      <div data-app-shell className="flex h-dvh overflow-hidden">
        {/*
          Sidebar (desktop, ≥md) sits inline at full viewport height;
          MobileNav (<md) is fixed-position above the main column. Both
          share state-bearing SidebarInner so logic isn't duplicated.
        */}
        {isSidebarRequired && (
          <>
            <Sidebar />
            <MobileNav />
          </>
        )}
        {/*
          Main is the scroll container — page-level scrolling happens here,
          not on the window, so the sidebar stays put at full height.
          pt-14 reserves space for the fixed mobile top bar; md:pt-0
          reclaims it on desktop where the sidebar is inline.
        */}
        <main
          className={cn(
            "flex-1 min-h-0 min-w-0 h-full overflow-y-auto",
            isSidebarRequired && "pt-14 md:pt-0",
          )}
          style={{ backgroundColor: "#F5F3EE" }}
        >
          <Outlet />
        </main>
      </div>
    </AuthGuard>
  );
}

function AuthOnlyLayout() {
  return (
    <AuthGuard>
      <Outlet />
    </AuthGuard>
  );
}

// Import AuthLayout eagerly too
import { AuthLayout } from "@/components/layout/AuthLayout";

// ─── Route tree ─────────────────────────────────────────────

const rootRoute = createRootRoute({ component: RootLayout });

const landingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  beforeLoad: () => {
    throw redirect({
      to: "/login",
    });
  },
});

const authLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "auth-layout",
  component: AuthLayout,
});

const loginRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "/login",
  component: Login,
});

const signupRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "/signup",
  component: Signup,
});

const forgotPasswordRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "/forgot-password",
  component: ForgotPassword,
});

const resetPasswordRoute = createRoute({
  getParentRoute: () => authLayoutRoute,
  path: "/reset-password",
  component: ResetPassword,
});

const authCallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/auth/callback",
  component: AuthCallback,
});

const onboardingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/onboarding",
  component: Onboarding,
});

const termsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/terms",
  component: Terms,
});

const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/privacy",
  component: Privacy,
});

// Candidate-facing route: no HireSort account exists behind it, so it hangs
// directly off rootRoute like termsRoute/privacyRoute above — no AuthGuard,
// no AppLayout. Never nest this under appLayoutRoute or authOnlyLayoutRoute.
const interviewJoinRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/interview/$token",
  component: InterviewJoin,
});

const appLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "app-layout",
  component: AppLayout,
});

const appLayoutNoSidebarRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "app-layout-no-sidebar",
  component: (props) => <AppLayout {...props} isSidebarRequired={false} />,
});

const authOnlyLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "auth-only-layout",
  component: AuthOnlyLayout,
});

const dashboardRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/dashboard",
  component: Dashboard,
});

const screeningsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/screenings",
  validateSearch: screeningsSearchSchema, // Zod schema for search params validation
  component: Screenings,

  search: {
    middlewares: [
      stripSearchParams({
        search: undefined,
        type: "Active",
      }),
    ],
  },
});

// const candidatesRoute = createRoute({
//   getParentRoute: () => appLayoutRoute,
//   path: "/candidates",
//   component: Candidates,
// });

const newScreeningRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/screenings/new",
  component: NewScreening,
});

const screeningDetailRoute = createRoute({
  getParentRoute: () => appLayoutRoute,

  path: "/screenings/$id",
  component: ScreeningDetail,
  // Fire-and-forget prefetch on Link hover (defaultPreload: "intent").
  // All three queries fire in parallel and populate React Query's cache,
  // so by the time the user clicks, the page renders from warm cache.
  // loader: ({ params }) => {
  //   const { id } = params;
  //   queryClient.prefetchQuery({ queryKey: ["screening", id], queryFn: () => getScreening(id) });
  //   queryClient.prefetchQuery({ queryKey: ["results", id], queryFn: () => getResults(id) });
  //   // queryClient.prefetchQuery({ queryKey: ["batch-progress", id], queryFn: () => getBatchProgress(id) });
  // },
  validateSearch: screeningDetailsSearchSchema, // Zod schema for search params validation

  search: {
    middlewares: [
      stripSearchParams(screeningDetailsSearchSchema.parse({}))
    ],
  },

});

const editRubricRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/screenings/$id/rubric",
  component: EditRubric,
  validateSearch: screeningDetailsSearchSchema,
});

const voiceConfigRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/screenings/$id/voice",
  component: VoiceConfigPage,
});

// Recruiter-facing config for the Round 1 browser interview. Authenticated,
// unlike /interview/$token below (the candidate's link) — it belongs beside
// the other screening routes, not off rootRoute.
const interviewConfigRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/screenings/$id/interview",
  component: InterviewConfigPage,
});

const voiceCallsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/screenings/$id/voice/calls",
  component: VoiceCalls,
});

// Round authoring screen: a hiring manager chats with an AI to build a
// round, then publishes it. Recruiter-facing, behind AuthGuard like its
// sibling screening routes above — never off rootRoute like
// interviewJoinRoute, which is the candidate's unauthenticated link.
// Path uses $id (not $screeningId) to match every other /screenings/$id/...
// route in this file; see api-contract.md R43 for the ruling.
const roundAuthoringRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/screenings/$id/rounds/$roundId",
  component: RoundAuthoring,
});

const resumeDetailRoute = createRoute({
  getParentRoute: () => authOnlyLayoutRoute,
  path: "/screenings/$id/$resumeId",
  component: ResumeDetail,
  // Two-pronged prefetch: the combined `resume-full` endpoint covers
  // detail + signed PDF URL in one HTTP round-trip; the screening query
  // is usually a cache-hit (came from /screenings/$id) but we prefetch
  // it too in case the user landed here via direct URL paste.
  loader: ({ params }) => {
    const { id, resumeId } = params;
    queryClient.prefetchQuery({
      queryKey: queryKeys.screening(id, resumeId),
      queryFn: () => getResumeDetailFull(id, resumeId),
    });
    queryClient.prefetchQuery({ queryKey: ["screening", id], queryFn: () => getScreening(id) });
  },
});

const transcriptRoute = createRoute({
  getParentRoute: () => authOnlyLayoutRoute,
  path: "/screenings/$id/voice/calls/$callId/transcript",
  component: TranscriptPage,
});

const talentSearchRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/talent-search",
  validateSearch: (search: Record<string, unknown>): { id?: string; job?: string } => ({
    ...(typeof search.id === "string" ? { id: search.id } : {}),
    ...(typeof search.job === "string" ? { job: search.job } : {}),
  }),
  component: TalentStartPage,
});

const talentQualityRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/talent-search/quality",
  component: QualityPage,
});

const talentPoolRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/talent-search/pool",
  validateSearch: (search: Record<string, unknown>): { job?: string; from?: string } => ({
    ...(typeof search.job === "string" ? { job: search.job } : {}),
    ...(typeof search.from === "string" ? { from: search.from } : {}),
  }),
  component: PoolPage,
});

const jobSearchParam = (search: Record<string, unknown>): { job?: string } =>
  typeof search.job === "string" ? { job: search.job } : {};

const talentJdRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/talent-search/$id",
  validateSearch: jobSearchParam,
  component: JdPage,
});

const talentProcessingRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/talent-search/$id/processing",
  validateSearch: jobSearchParam,
  component: ProcessingPage,
});

const talentCandidatesRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/talent-search/$id/candidates",
  validateSearch: jobSearchParam,
  component: CandidatesPage,
});

const settingsRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/settings",
  component: Settings,
});

const profileRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/profile",
  component: Profile,
});

const usageRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/usage",
  component: Usage,
});

const changePasswordRoute = createRoute({
  getParentRoute: () => appLayoutRoute,
  path: "/settings/password",
  component: ChangePassword,
});



const upgradePlanRoute = createRoute({
  getParentRoute: () => appLayoutNoSidebarRoute,
  path: "/upgrade",
  component: UgradePlan,
});

const contactUsRoute = createRoute({
  getParentRoute: () => appLayoutNoSidebarRoute,
  path: "/contact",
  component: ContactUs,
});

const checkoutRoute = createRoute({
  getParentRoute: () => appLayoutNoSidebarRoute,
  path: "/checkout/$plan",
  component: Checkout,
  validateSearch: (search: Record<string, unknown>) => ({
    cycle: search.cycle === "yearly" ? "yearly" : "monthly",
    from: typeof search.from === "string" ? search.from : undefined,
  }),
});


// ─── Build router ───────────────────────────────────────────

// Development only: the interview coding pane on its own, with no LiveKit
// room behind it. Lazy, and never registered in a production build.
// Development only: talent search screens with sample data.
const devTalentSearchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dev/talent-search",
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("@/modules/talent-search/routes/TalentSearchPreview"))
    : undefined,
});

const devCodingPaneRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dev/coding-pane",
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("@/routes/interview/dev/CodingPanePreview"))
    : undefined,
});

// Development only: the spoken stage (interviewer orb) with a synthetic
// voice level and buttons for each presence state.
const devSpokenStageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dev/spoken-stage",
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("@/routes/interview/dev/SpokenStagePreview"))
    : undefined,
});

// Development only: the whole connected interview screen (agenda rail,
// spoken and coding layouts) with sample data and no LiveKit room.
const devInterviewRoomRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/dev/interview-room",
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("@/routes/interview/dev/RoomLayoutPreview"))
    : undefined,
});

const routeTree = rootRoute.addChildren([
  landingRoute,
  authLayoutRoute.addChildren([loginRoute, signupRoute, forgotPasswordRoute, resetPasswordRoute]),
  authCallbackRoute,
  onboardingRoute,
  termsRoute,
  privacyRoute,
  interviewJoinRoute,
  ...(import.meta.env.DEV ? [devCodingPaneRoute, devSpokenStageRoute, devInterviewRoomRoute, devTalentSearchRoute] : []),
  appLayoutNoSidebarRoute.addChildren([
    upgradePlanRoute,
    contactUsRoute,
    checkoutRoute,
  ]),
  authOnlyLayoutRoute.addChildren([
    resumeDetailRoute,
    transcriptRoute,
  ]),
  appLayoutRoute.addChildren([
    dashboardRoute,
    screeningsRoute,
    talentSearchRoute,
    talentQualityRoute,
    talentPoolRoute,
    talentJdRoute,
    talentProcessingRoute,
    talentCandidatesRoute,
    // candidatesRoute,
    newScreeningRoute,
    screeningDetailRoute,
    editRubricRoute,
    voiceConfigRoute,
    interviewConfigRoute,
    voiceCallsRoute,
    roundAuthoringRoute,
    settingsRoute,
    profileRoute,
    usageRoute,
    changePasswordRoute,
  ]),
]);

const router = createRouter({
  routeTree,
  defaultNotFoundComponent: NotFound,
  // Begin route prep on link hover/touch-start so click → render is instant.
  // Components are eagerly imported, so this primarily warms router state and
  // any beforeLoad resolves; component-level useQuery still runs on mount, but
  // by then the route is mounted earlier.
  defaultPreload: "intent",
  defaultPreloadStaleTime: 0,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

// ─── App ────────────────────────────────────────────────────
import { useAnalytics } from "@/analytics";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
export function App() {
  const { user } = useAuth();

  const analytics = useAnalytics();

  useEffect(() => {
    if (!user) return;
    console.log("setting user in analytics", user.id, user.user_metadata?.full_name);
    analytics.identify(user.id, {
      name: user.user_metadata?.full_name,
    });
  }, [user?.id, user?.user_metadata?.full_name, analytics]);

  return (
    <>
      <RouterProvider router={router}  />
      <Toaster position="top-right" richColors={true} duration={2700}/>
    </>
  );
}
