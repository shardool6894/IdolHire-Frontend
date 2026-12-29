import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Homepage from "../components/homepage.jsx";
import RecruiterLoginPage from "../components/recruiter/login-page.jsx";
import CandidateLoginPage from "../components/candidate/login-page.jsx";
import ResetPassword from "../components/resetPassword.jsx";
import RecruiterLayout from "../components/recruiter/RecruiterLayout.jsx"
import CandidateLayout from "../components/candidate/CandidateLayout.jsx"

// Pages load on demand. The test page pulls in the code editor, so candidates only download it when they
// start a test, and the recruiter pages are never sent to candidates at all.
const AssessmentsUI = lazy(() => import("../components/recruiter/assessments.jsx"));
const NewAssessment = lazy(() => import("../components/recruiter/newAssessment.jsx"));
const AssessmentResult = lazy(() => import("../components/recruiter/assessmentResult.jsx"));
const AssessmentDashboard = lazy(() => import("../components/recruiter/assessmentDashboard.jsx"));
const AiComparison = lazy(() => import("../components/recruiter/aiComparison.jsx"));
const JoinAssessment = lazy(() => import("../components/candidate/joinAssessment.jsx"));
const AssessmentTest = lazy(() => import("../components/candidate/assessmentTest.jsx"));

const infoPage = (name) => lazy(() => import("../components/InfoPages.jsx").then((m) => ({ default: m[name] })));
const About = infoPage("About");
const Admin = lazy(() => import("../components/admin/AdminPage.jsx"));

function PageLoading() {
  return (
    <p role="status" aria-live="polite" className="p-8 text-xs text-ink-light">
      Loading...
    </p>
  );
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<PageLoading />}>
    <Routes>
      <Route path="/" element={<Homepage />} />
      <Route path="/about" element={<About />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/recruiter/auth" element={<RecruiterLoginPage />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/candidate/auth" element={<CandidateLoginPage />} />
      <Route element={<RecruiterLayout />}>
        <Route path="/recruiter/assessments" element={<AssessmentsUI />} />
        <Route path="/recruiter/assessments/new" element={<NewAssessment />} />
        <Route path="/recruiter/assessments/:id" element={<AssessmentResult />} />
        <Route path="/recruiter/assessments/:id/monitor" element={<AssessmentDashboard />} />
        <Route path="/recruiter/assessments/:id/comparison" element={<AiComparison />} />
      </Route>
      <Route element={<CandidateLayout />}>
        <Route path="/candidate/join" element={<JoinAssessment />} />
        <Route path="/candidate/test/:token" element={<AssessmentTest />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
