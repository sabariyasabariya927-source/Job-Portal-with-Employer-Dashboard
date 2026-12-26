import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { MemoryRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import AdminDashboard from "./AdminDashboard";
import Users from "./Users";
import Jobs from "./Jobs";
import Companies from "./Companies";
import Applications from "./Applications";
import Reports from "./Reports";
import Settings from "./Settings";
import EmployerDashboard from "./EmployerDashboard";
import SeekerDashboard from "./SeekerDashboard";

const mockData = {
  users: [
    { id: 1, name: "Admin User", email: "admin@portal.test", role: "ADMIN", verified: true },
    { id: 2, name: "Pending User", email: "pending@portal.test", role: "JOBSEEKER", verified: false }
  ],
  employers: [{ employerID: 101, userID: 10, companyName: "Acme Corp", companyDescription: "Tech", location: "Chennai" }],
  jobseekers: [{ seekerID: 201, userID: 20, fullName: "Rahul Kumar", email: "rahul@portal.test" }],
  categories: [{ categoryID: 1, categoryName: "Software" }],
  companies: [{ companyID: 301, employerID: 101, categoryID: 1, companyName: "Acme Corp", description: "Tech", location: "Chennai", website: "https://acme.test" }],
  jobs: [{ jobID: 1, employerID: 101, categoryID: 1, title: "Java Developer", description: "Spring Boot", location: "Chennai", salary: 60000, jobType: "Full Time" }],
  resumes: [{ resumeID: 501, seekerID: 201, filePath: null, skills: "Java", education: "B.E", experience: "1 yr" }],
  applications: [{ applicationID: 1001, jobID: 1, seekerID: 201, resumeID: 501, status: "Rejected", appliedDate: "2026-05-15T10:30:00" }]
};

function wrap(ui, role) {
  localStorage.clear();
  localStorage.setItem("token", "mock.jwt.token");
  localStorage.setItem("role", role);
  localStorage.setItem("email", `${role.toLowerCase()}@portal.test`);
  return render(
    <AuthProvider>
      <MemoryRouter>{ui}</MemoryRouter>
    </AuthProvider>
  );
}

let consoleErrorSpy;

beforeEach(() => {
  consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(axios, "get").mockImplementation((url) => {
    const s = String(url);
    if (s.endsWith("/api/users/me")) return Promise.resolve({ data: { id: 10, name: "Portal User", email: "portal@test", role: localStorage.getItem("role"), verified: true } });
    if (s.endsWith("/api/users")) return Promise.resolve({ data: mockData.users });
    if (s.includes("/api/employers/user/")) return Promise.resolve({ data: mockData.employers[0] });
    if (s.endsWith("/api/employers")) return Promise.resolve({ data: mockData.employers });
    if (s.includes("/api/jobseekers/user/")) return Promise.resolve({ data: mockData.jobseekers[0] });
    if (s.endsWith("/api/jobseekers")) return Promise.resolve({ data: mockData.jobseekers });
    if (s.endsWith("/api/categories")) return Promise.resolve({ data: mockData.categories });
    if (s.endsWith("/api/companies")) return Promise.resolve({ data: mockData.companies });
    if (s.endsWith("/api/jobs")) return Promise.resolve({ data: mockData.jobs });
    if (s.endsWith("/api/resumes")) return Promise.resolve({ data: mockData.resumes });
    if (s.endsWith("/api/applications")) return Promise.resolve({ data: mockData.applications });
    return Promise.resolve({ data: {} });
  });
});

afterEach(() => {
  expect(consoleErrorSpy).not.toHaveBeenCalled();
  jest.restoreAllMocks();
});

describe("Phase 5 Dashboard Smoke & Workflow Tests (Zero Console Errors)", () => {
  test("AdminDashboard renders overview stats, jobs, applications, and pending users", async () => {
    wrap(<AdminDashboard />, "ADMIN");
    expect((await screen.findAllByText(/Java Developer/)).length).toBeGreaterThan(0);
    expect(screen.getByText("Pending")).toBeInTheDocument();
  });

  test("Admin Users page renders filters and pending verification action", async () => {
    wrap(<Users />, "ADMIN");
    expect(await screen.findByText("pending@portal.test")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Verify" })).toBeInTheDocument();
  });

  test("Admin Jobs page renders category, edit modal, and delete actions", async () => {
    wrap(<Jobs />, "ADMIN");
    expect(await screen.findByText("Java Developer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  test("Admin Companies & Categories page renders CRUD controls", async () => {
    wrap(<Companies />, "ADMIN");
    expect((await screen.findAllByText("Software")).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "+ Add Company" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Add Category" })).toBeInTheDocument();
  });

  test("Admin Applications page renders red Rejected badge and formatted date", async () => {
    wrap(<Applications />, "ADMIN");
    const badge = await screen.findByText("Rejected", { selector: "span" });
    expect(badge).toHaveStyle({ color: "rgb(132, 32, 41)" });
    expect(screen.getByText(/2026/)).toBeInTheDocument();
  });

  test("Admin Reports page renders breakdowns and CSV export", async () => {
    wrap(<Reports />, "ADMIN");
    expect(await screen.findByText("Users by Role")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Export CSV/i })).toBeInTheDocument();
  });

  test("Admin Settings page renders live profile and change password form", async () => {
    wrap(<Settings />, "ADMIN");
    expect(await screen.findByText("Portal User")).toBeInTheDocument();
    expect(screen.getByText(/Change Password/)).toBeInTheDocument();
  });

  test("Employer Dashboard switches cleanly across Overview, Applicants, and Company Profile tabs", async () => {
    wrap(<EmployerDashboard />, "EMPLOYER");
    expect(await screen.findByText("Java Developer")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Applicants/i }));
    expect(await screen.findByText("Rahul Kumar")).toBeInTheDocument();
    expect(screen.getByText("rahul@portal.test")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Company Profile/i }));
    await waitFor(() => expect(screen.getByDisplayValue("Acme Corp")).toBeInTheDocument());
  });

  test("Job Seeker Dashboard switches cleanly across Browse, Applications, Resume, and Profile tabs", async () => {
    wrap(<SeekerDashboard />, "JOBSEEKER");
    expect(await screen.findByText("Java Developer")).toBeInTheDocument();
    expect(screen.getByText("Software", { selector: "option" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "My Applications" }));
    expect(await screen.findByRole("button", { name: "Withdraw Application" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "My Resume" }));
    expect(await screen.findByRole("button", { name: "Delete Resume" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "My Profile" }));
    await waitFor(() => expect(screen.getByDisplayValue("Rahul Kumar")).toBeInTheDocument());
  });
});
