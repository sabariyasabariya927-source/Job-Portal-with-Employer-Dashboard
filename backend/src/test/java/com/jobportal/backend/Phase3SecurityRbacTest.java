package com.jobportal.backend;

import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import com.jobportal.backend.controller.ApplicationController;
import com.jobportal.backend.controller.CategoryController;
import com.jobportal.backend.controller.CompanyController;
import com.jobportal.backend.controller.EmployerController;
import com.jobportal.backend.controller.GlobalExceptionHandler;
import com.jobportal.backend.controller.JobController;
import com.jobportal.backend.controller.JobSeekerController;
import com.jobportal.backend.controller.ResumeController;
import com.jobportal.backend.controller.UserController;
import com.jobportal.backend.entity.Application;
import com.jobportal.backend.entity.Category;
import com.jobportal.backend.entity.Company;
import com.jobportal.backend.entity.Employer;
import com.jobportal.backend.entity.Job;
import com.jobportal.backend.entity.JobSeeker;
import com.jobportal.backend.entity.Resume;
import com.jobportal.backend.entity.User;
import com.jobportal.backend.repository.ApplicationRepository;
import com.jobportal.backend.repository.CategoryRepository;
import com.jobportal.backend.repository.CompanyRepository;
import com.jobportal.backend.repository.EmployerRepository;
import com.jobportal.backend.repository.JobRepository;
import com.jobportal.backend.repository.JobSeekerRepository;
import com.jobportal.backend.repository.ResumeRepository;
import com.jobportal.backend.repository.UserRepository;
import com.jobportal.backend.security.JwtAuthenticationFilter;
import com.jobportal.backend.security.JwtService;
import com.jobportal.backend.security.SecurityConfig;
import com.jobportal.backend.service.ApplicationService;
import com.jobportal.backend.service.CategoryService;
import com.jobportal.backend.service.EmailService;
import com.jobportal.backend.service.EmployerService;
import com.jobportal.backend.service.JobSeekerService;
import com.jobportal.backend.service.JobService;
import com.jobportal.backend.service.PasswordService;
import com.jobportal.backend.service.ResumeService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;
import org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(
        classes = Phase3SecurityRbacTest.TestApp.class,
        properties = {
                "JWT_SECRET=phase3-rbac-test-secret-key-at-least-32-chars-987654",
                "jwt.expiration-seconds=3600",
                "cors.allowed-origins=http://localhost:3000"
        })
@AutoConfigureMockMvc
class Phase3SecurityRbacTest {

    private static final String TEST_SECRET = "phase3-rbac-test-secret-key-at-least-32-chars-987654";

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtService jwtService;
    @Autowired private PasswordService passwordService;
    @Autowired private TestStore store;

    private String adminToken;
    private String emp1Token;
    private String emp2Token;
    private String seeker1Token;
    private String seeker2Token;

    @BeforeEach
    void resetAndIssueTokens() {
        store.reset(passwordService);
        adminToken = jwtService.generateToken(1, "admin@portal.test", "ADMIN", null);
        emp1Token = jwtService.generateToken(10, "emp1@portal.test", "EMPLOYER", 101L);
        emp2Token = jwtService.generateToken(11, "emp2@portal.test", "EMPLOYER", 102L);
        seeker1Token = jwtService.generateToken(20, "seeker1@portal.test", "JOBSEEKER", 201L);
        seeker2Token = jwtService.generateToken(21, "seeker2@portal.test", "JOBSEEKER", 202L);
    }

    @Test
    void bcryptHashesWithUniqueSaltsAndMatchesCorrectly() {
        String h1 = passwordService.encode("StrongPass!123");
        String h2 = passwordService.encode("StrongPass!123");
        assertTrue(passwordService.isEncoded(h1));
        assertTrue(h1.startsWith("$2"));
        assertNotEquals(h1, h2);
        assertTrue(passwordService.matches("StrongPass!123", h1));
        assertFalse(passwordService.matches("WrongPass!123", h1));
    }

    @Test
    void registrationLoginAndSensitiveFieldProtectionWorkForAllRoles() throws Exception {
        // Admin self-registration is blocked
        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Hacker\",\"email\":\"h@portal.test\",\"password\":\"Password123!\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        // Job seeker registration succeeds with BCrypt hash & unverified flag
        mockMvc.perform(post("/api/users/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"New Seeker\",\"email\":\"NewSeeker@Portal.Test\",\"password\":\"Password123!\",\"role\":\"JOB_SEEKER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.verified").value(false))
                .andExpect(content().string(not(containsString("Password123!"))));

        User storedNew = store.users.values().stream()
                .filter(u -> "newseeker@portal.test".equals(u.getEmail()))
                .findFirst().orElseThrow();
        assertTrue(passwordService.isEncoded(storedNew.getPassword()));
        assertFalse(storedNew.isVerified());

        // Login while unverified -> 403
        mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"newseeker@portal.test\",\"password\":\"Password123!\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.needsVerification").value(true));

        // Wrong password -> 401
        mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"admin@portal.test\",\"password\":\"WrongPassword!\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));

        // Valid login for all 3 roles + no secret leaks
        for (String[] creds : new String[][] {
                {"admin@portal.test", "AdminPass!123", "ADMIN"},
                {"emp1@portal.test", "Emp1Pass!123", "EMPLOYER"},
                {"seeker1@portal.test", "Seek1Pass!123", "JOBSEEKER"}
        }) {
            mockMvc.perform(post("/api/users/login")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(String.format("{\"email\":\"%s\",\"password\":\"%s\"}", creds[0], creds[1])))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.role").value(creds[2]))
                    .andExpect(jsonPath("$.token").isNotEmpty())
                    .andExpect(content().string(not(containsString("password"))))
                    .andExpect(content().string(not(containsString("verificationToken"))))
                    .andExpect(content().string(not(containsString("passwordResetToken"))));
        }

        // Legacy plaintext row upgrades automatically to BCrypt on login
        User legacy = store.users.get(22);
        assertFalse(passwordService.isEncoded(legacy.getPassword()));
        mockMvc.perform(post("/api/users/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"legacy@portal.test\",\"password\":\"LegacyPlain123\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty());
        assertTrue(passwordService.isEncoded(legacy.getPassword()));
    }

    @Test
    void unauthenticatedAndExpiredRequestsReturn401AndPublicCatalogIsOpen() throws Exception {
        // Public catalog endpoints
        mockMvc.perform(get("/api/jobs")).andExpect(status().isOk());
        mockMvc.perform(get("/api/categories")).andExpect(status().isOk());
        mockMvc.perform(get("/api/companies")).andExpect(status().isOk());

        // Protected endpoints without token -> 401
        for (String path : new String[] {
                "/api/users", "/api/users/me", "/api/employers", "/api/jobseekers",
                "/api/applications", "/api/resumes", "/api/resumes/501/view", "/uploads/resumes/a.pdf"
        }) {
            mockMvc.perform(get(path)).andExpect(status().isUnauthorized());
        }
        mockMvc.perform(post("/api/jobs/add")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Hack\"}"))
                .andExpect(status().isUnauthorized());

        // Expired token -> 401
        JwtService expiredService = new JwtService(TEST_SECRET, 1);
        String expiredTok = expiredService.generateToken(1, "admin@portal.test", "ADMIN", null);
        Thread.sleep(1100);
        mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer " + expiredTok))
                .andExpect(status().isUnauthorized());

        // Static /uploads/** denied even WITH valid Admin JWT
        mockMvc.perform(get("/uploads/resumes/a.pdf").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminOnlyEndpointsEnforceRoleAndHideSecrets() throws Exception {
        // Non-admins receive 403
        for (String tok : new String[] { emp1Token, seeker1Token }) {
            mockMvc.perform(get("/api/users").header("Authorization", "Bearer " + tok))
                    .andExpect(status().isForbidden());
            mockMvc.perform(patch("/api/users/23/verify").header("Authorization", "Bearer " + tok))
                    .andExpect(status().isForbidden());
            mockMvc.perform(get("/api/employers").header("Authorization", "Bearer " + tok))
                    .andExpect(status().isForbidden());
            mockMvc.perform(post("/api/categories/add")
                            .header("Authorization", "Bearer " + tok)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"categoryName\":\"NewCat\"}"))
                    .andExpect(status().isForbidden());
            mockMvc.perform(delete("/api/employers/101").header("Authorization", "Bearer " + tok))
                    .andExpect(status().isForbidden());
            mockMvc.perform(delete("/api/jobseekers/201").header("Authorization", "Bearer " + tok))
                    .andExpect(status().isForbidden());
        }

        // Admin succeeds and responses contain no sensitive fields
        mockMvc.perform(get("/api/users").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("password"))))
                .andExpect(content().string(not(containsString("verificationToken"))))
                .andExpect(content().string(not(containsString("passwordResetToken"))));

        mockMvc.perform(get("/api/users/me").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(content().string(not(containsString("password"))));

        mockMvc.perform(patch("/api/users/23/verify").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.verified").value(true));

        mockMvc.perform(post("/api/categories/add")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"categoryName\":\"Cloud\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void employerCanOnlyAccessOwnJobsApplicantsCompaniesAndSubmittedResumes() throws Exception {
        // Own job allowed, other employer's job forbidden
        mockMvc.perform(put("/api/jobs/1")
                        .header("Authorization", "Bearer " + emp1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Updated Java Dev\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(put("/api/jobs/2")
                        .header("Authorization", "Bearer " + emp1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Hijack\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/jobs/2").header("Authorization", "Bearer " + emp1Token))
                .andExpect(status().isForbidden());

        // Scoped applications & applicants
        mockMvc.perform(get("/api/applications").header("Authorization", "Bearer " + emp1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].applicationID").value(1001));
        mockMvc.perform(get("/api/jobseekers").header("Authorization", "Bearer " + emp1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].seekerID").value(201));
        mockMvc.perform(get("/api/jobseekers/202").header("Authorization", "Bearer " + emp1Token))
                .andExpect(status().isForbidden());

        // Strict resume privacy (501 submitted to emp1, 503 unsubmitted private resume of seeker1, 502 seeker2)
        mockMvc.perform(get("/api/resumes").header("Authorization", "Bearer " + emp1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].resumeID").value(501));
        mockMvc.perform(get("/api/resumes/503").header("Authorization", "Bearer " + emp1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/resumes/502").header("Authorization", "Bearer " + emp1Token))
                .andExpect(status().isForbidden());

        // Status update own vs foreign
        mockMvc.perform(patch("/api/applications/1001/status")
                        .header("Authorization", "Bearer " + emp1Token)
                        .contentType(MediaType.TEXT_PLAIN)
                        .content("Shortlisted"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("Shortlisted"));
        mockMvc.perform(patch("/api/applications/1002/status")
                        .header("Authorization", "Bearer " + emp1Token)
                        .contentType(MediaType.TEXT_PLAIN)
                        .content("Shortlisted"))
                .andExpect(status().isForbidden());

        // Own employer profile vs foreign employer profile
        mockMvc.perform(get("/api/employers/101").header("Authorization", "Bearer " + emp1Token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/employers/102").header("Authorization", "Bearer " + emp1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/employers/user/11").header("Authorization", "Bearer " + emp1Token))
                .andExpect(status().isForbidden());

        // Foreign company update blocked
        mockMvc.perform(put("/api/companies/302")
                        .header("Authorization", "Bearer " + emp1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyName\":\"Hijack Corp\"}"))
                .andExpect(status().isForbidden());

        // Employer cannot apply or delete applications
        mockMvc.perform(post("/api/applications/add")
                        .header("Authorization", "Bearer " + emp1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jobID\":2}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/applications/1001").header("Authorization", "Bearer " + emp1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/resumes/add")
                        .header("Authorization", "Bearer " + emp1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"skills\":\"Java\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void jobSeekerCanOnlyAccessOwnProfileResumesAndApplications() throws Exception {
        // Own vs other user lookup
        mockMvc.perform(get("/api/users/seeker1@portal.test").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("password"))));
        mockMvc.perform(get("/api/users/seeker2@portal.test").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isForbidden());

        // Own vs other seeker profile + directory blocked
        mockMvc.perform(get("/api/jobseekers").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/jobseekers/201").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/jobseekers/202").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/jobseekers/user/21").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isForbidden());

        // Resumes scoped to seeker1 (501 & 503 own, 502 forbidden)
        mockMvc.perform(get("/api/resumes").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));
        mockMvc.perform(get("/api/resumes/502").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(delete("/api/resumes/502").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isForbidden());

        // Applications scoped to seeker1
        mockMvc.perform(get("/api/applications").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].applicationID").value(1001));
        mockMvc.perform(get("/api/applications/1002").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/applications/add")
                        .header("Authorization", "Bearer " + seeker1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jobID\":2,\"resumeID\":502}"))
                .andExpect(status().isForbidden());

        // Seeker cannot perform employer/admin actions
        mockMvc.perform(post("/api/jobs/add")
                        .header("Authorization", "Bearer " + seeker1Token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Nope\"}"))
                .andExpect(status().isForbidden());
        mockMvc.perform(patch("/api/applications/1001/status")
                        .header("Authorization", "Bearer " + seeker1Token)
                        .contentType(MediaType.TEXT_PLAIN)
                        .content("Selected"))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/employers/101").header("Authorization", "Bearer " + seeker1Token))
                .andExpect(status().isForbidden());
    }

    @Test
    void changePasswordRequiresAuthCurrentPasswordAndUpdatesBcryptHash() throws Exception {
        mockMvc.perform(post("/api/users/change-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"AdminPass!123\",\"newPassword\":\"NewAdminPass!1\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/users/change-password")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"WrongOld!123\",\"newPassword\":\"NewAdminPass!1\"}"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/users/change-password")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"AdminPass!123\",\"newPassword\":\"short\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/users/change-password")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"AdminPass!123\",\"newPassword\":\"AdminPass!123\"}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/users/change-password")
                        .header("Authorization", "Bearer " + adminToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"AdminPass!123\",\"newPassword\":\"NewAdminPass!1\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));

        assertTrue(passwordService.matches("NewAdminPass!1", store.users.get(1).getPassword()));
        assertFalse(passwordService.matches("AdminPass!123", store.users.get(1).getPassword()));
    }

    @SpringBootConfiguration
    @EnableAutoConfiguration(exclude = {
            DataSourceAutoConfiguration.class,
            HibernateJpaAutoConfiguration.class,
            UserDetailsServiceAutoConfiguration.class
    })
    @Import({
            SecurityConfig.class,
            JwtAuthenticationFilter.class,
            JwtService.class,
            PasswordService.class,
            GlobalExceptionHandler.class,
            UserController.class,
            JobController.class,
            ApplicationController.class,
            ResumeController.class,
            EmployerController.class,
            JobSeekerController.class,
            CompanyController.class,
            CategoryController.class,
            EmployerService.class,
            JobSeekerService.class,
            JobService.class,
            ApplicationService.class,
            ResumeService.class,
            CategoryService.class
    })
    static class TestApp {
        @Bean TestStore testStore() { return new TestStore(); }
        @Bean EmailService emailService() { return mock(EmailService.class); }
        @Bean UserRepository userRepository(TestStore s) { return s.userRepo; }
        @Bean EmployerRepository employerRepository(TestStore s) { return s.employerRepo; }
        @Bean JobSeekerRepository jobSeekerRepository(TestStore s) { return s.seekerRepo; }
        @Bean JobRepository jobRepository(TestStore s) { return s.jobRepo; }
        @Bean ApplicationRepository applicationRepository(TestStore s) { return s.appRepo; }
        @Bean ResumeRepository resumeRepository(TestStore s) { return s.resumeRepo; }
        @Bean CompanyRepository companyRepository(TestStore s) { return s.companyRepo; }
        @Bean CategoryRepository categoryRepository(TestStore s) { return s.categoryRepo; }
    }

    static class TestStore {
        final Map<Integer, User> users = new LinkedHashMap<>();
        final Map<Long, Employer> employers = new LinkedHashMap<>();
        final Map<Long, JobSeeker> seekers = new LinkedHashMap<>();
        final Map<Integer, Job> jobs = new LinkedHashMap<>();
        final Map<Long, Application> applications = new LinkedHashMap<>();
        final Map<Long, Resume> resumes = new LinkedHashMap<>();
        final Map<Long, Company> companies = new LinkedHashMap<>();
        final Map<Long, Category> categories = new LinkedHashMap<>();

        final UserRepository userRepo = mock(UserRepository.class);
        final EmployerRepository employerRepo = mock(EmployerRepository.class);
        final JobSeekerRepository seekerRepo = mock(JobSeekerRepository.class);
        final JobRepository jobRepo = mock(JobRepository.class);
        final ApplicationRepository appRepo = mock(ApplicationRepository.class);
        final ResumeRepository resumeRepo = mock(ResumeRepository.class);
        final CompanyRepository companyRepo = mock(CompanyRepository.class);
        final CategoryRepository categoryRepo = mock(CategoryRepository.class);

        TestStore() {
            AtomicInteger userSeq = new AtomicInteger(100);
            when(userRepo.findAll()).thenAnswer(i -> new ArrayList<>(users.values()));
            when(userRepo.findById(anyInt())).thenAnswer(i -> Optional.ofNullable(users.get(i.<Integer>getArgument(0))));
            when(userRepo.findByEmail(anyString())).thenAnswer(i ->
                    users.values().stream().filter(u -> u.getEmail().equalsIgnoreCase(i.getArgument(0))).findFirst());
            when(userRepo.save(any(User.class))).thenAnswer(i -> {
                User u = i.getArgument(0);
                if (u.getId() == null) u.setId(userSeq.getAndIncrement());
                users.put(u.getId(), u);
                return u;
            });

            AtomicLong empSeq = new AtomicLong(200);
            when(employerRepo.findAll()).thenAnswer(i -> new ArrayList<>(employers.values()));
            when(employerRepo.findById(anyLong())).thenAnswer(i -> Optional.ofNullable(employers.get(i.<Long>getArgument(0))));
            when(employerRepo.existsById(anyLong())).thenAnswer(i -> employers.containsKey(i.<Long>getArgument(0)));
            when(employerRepo.findFirstByUserIDOrderByEmployerIDAsc(anyLong())).thenAnswer(i ->
                    employers.values().stream().filter(e -> Objects.equals(e.getUserID(), i.<Long>getArgument(0))).findFirst());
            when(employerRepo.save(any(Employer.class))).thenAnswer(i -> {
                Employer e = i.getArgument(0);
                if (e.getEmployerID() == null) e.setEmployerID(empSeq.getAndIncrement());
                employers.put(e.getEmployerID(), e);
                return e;
            });

            AtomicLong seekSeq = new AtomicLong(300);
            when(seekerRepo.findAll()).thenAnswer(i -> new ArrayList<>(seekers.values()));
            when(seekerRepo.findById(anyLong())).thenAnswer(i -> Optional.ofNullable(seekers.get(i.<Long>getArgument(0))));
            when(seekerRepo.findFirstByUserIDOrderBySeekerIDAsc(anyLong())).thenAnswer(i ->
                    seekers.values().stream().filter(s -> Objects.equals(s.getUserID(), i.<Long>getArgument(0))).findFirst());
            when(seekerRepo.save(any(JobSeeker.class))).thenAnswer(i -> {
                JobSeeker s = i.getArgument(0);
                if (s.getSeekerID() == null) s.setSeekerID(seekSeq.getAndIncrement());
                seekers.put(s.getSeekerID(), s);
                return s;
            });

            when(jobRepo.findAll()).thenAnswer(i -> new ArrayList<>(jobs.values()));
            when(jobRepo.findById(anyInt())).thenAnswer(i -> Optional.ofNullable(jobs.get(i.<Integer>getArgument(0))));
            when(jobRepo.save(any(Job.class))).thenAnswer(i -> {
                Job j = i.getArgument(0);
                jobs.put(j.getJobID(), j);
                return j;
            });

            when(appRepo.findAll()).thenAnswer(i -> new ArrayList<>(applications.values()));
            when(appRepo.findById(anyLong())).thenAnswer(i -> Optional.ofNullable(applications.get(i.<Long>getArgument(0))));
            when(appRepo.existsByJobIDAndSeekerID(anyLong(), anyLong())).thenAnswer(i ->
                    applications.values().stream().anyMatch(a ->
                            Objects.equals(a.getJobID(), i.<Long>getArgument(0))
                            && Objects.equals(a.getSeekerID(), i.<Long>getArgument(1))));
            when(appRepo.save(any(Application.class))).thenAnswer(i -> {
                Application a = i.getArgument(0);
                applications.put(a.getApplicationID(), a);
                return a;
            });

            when(resumeRepo.findAll()).thenAnswer(i -> new ArrayList<>(resumes.values()));
            when(resumeRepo.findById(anyLong())).thenAnswer(i -> Optional.ofNullable(resumes.get(i.<Long>getArgument(0))));

            when(companyRepo.findAll()).thenAnswer(i -> new ArrayList<>(companies.values()));
            when(companyRepo.findById(anyLong())).thenAnswer(i -> Optional.ofNullable(companies.get(i.<Long>getArgument(0))));
            when(companyRepo.save(any(Company.class))).thenAnswer(i -> {
                Company c = i.getArgument(0);
                companies.put(c.getCompanyID(), c);
                return c;
            });

            when(categoryRepo.findAll()).thenAnswer(i -> new ArrayList<>(categories.values()));
            when(categoryRepo.save(any(Category.class))).thenAnswer(i -> {
                Category c = i.getArgument(0);
                if (c.getCategoryID() == null) c.setCategoryID(99L);
                categories.put(c.getCategoryID(), c);
                return c;
            });
        }

        void reset(PasswordService pw) {
            users.clear(); employers.clear(); seekers.clear(); jobs.clear();
            applications.clear(); resumes.clear(); companies.clear(); categories.clear();

            users.put(1, user(1, "Admin", "admin@portal.test", pw.encode("AdminPass!123"), "ADMIN", true, null));
            users.put(10, user(10, "Emp One", "emp1@portal.test", pw.encode("Emp1Pass!123"), "EMPLOYER", true, null));
            users.put(11, user(11, "Emp Two", "emp2@portal.test", pw.encode("Emp2Pass!123"), "EMPLOYER", true, null));
            users.put(20, user(20, "Seeker One", "seeker1@portal.test", pw.encode("Seek1Pass!123"), "JOBSEEKER", true, null));
            users.put(21, user(21, "Seeker Two", "seeker2@portal.test", pw.encode("Seek2Pass!123"), "JOBSEEKER", true, null));
            users.put(22, user(22, "Legacy", "legacy@portal.test", "LegacyPlain123", "JOBSEEKER", true, null));
            users.put(23, user(23, "Pending", "pending@portal.test", pw.encode("Pending!123"), "JOBSEEKER", false, "verify-tok-23"));

            Employer e1 = new Employer(10L, "Emp One Co", "Desc", "Chennai"); e1.setEmployerID(101L);
            Employer e2 = new Employer(11L, "Emp Two Co", "Desc", "Delhi"); e2.setEmployerID(102L);
            employers.put(101L, e1); employers.put(102L, e2);

            JobSeeker s1 = new JobSeeker(20L, "Seeker One", "seeker1@portal.test"); s1.setSeekerID(201L);
            JobSeeker s2 = new JobSeeker(21L, "Seeker Two", "seeker2@portal.test"); s2.setSeekerID(202L);
            seekers.put(201L, s1); seekers.put(202L, s2);

            Job j1 = new Job(101, 1L, "Java Dev", "d", "Chennai", 50000.0, "Full Time"); j1.setJobID(1);
            Job j2 = new Job(102, 1L, "Python Dev", "d", "Delhi", 60000.0, "Full Time"); j2.setJobID(2);
            jobs.put(1, j1); jobs.put(2, j2);

            Resume r1 = new Resume(201L, "/uploads/resumes/a.pdf", "Java", "BE", "1y"); r1.setResumeID(501L);
            Resume r2 = new Resume(202L, "/uploads/resumes/b.pdf", "Python", "BE", "2y"); r2.setResumeID(502L);
            Resume r3 = new Resume(201L, "/uploads/resumes/c.pdf", "Private", "BE", "1y"); r3.setResumeID(503L);
            resumes.put(501L, r1); resumes.put(502L, r2); resumes.put(503L, r3);

            Application a1 = new Application(1L, 201L, 501L, "Applied"); a1.setApplicationID(1001L);
            Application a2 = new Application(2L, 202L, 502L, "Applied"); a2.setApplicationID(1002L);
            applications.put(1001L, a1); applications.put(1002L, a2);

            Company c1 = new Company(101, 1L, "Emp One Co", "Desc", "Chennai", "https://one.test"); c1.setCompanyID(301L);
            Company c2 = new Company(102, 1L, "Emp Two Co", "Desc", "Delhi", "https://two.test"); c2.setCompanyID(302L);
            companies.put(301L, c1); companies.put(302L, c2);

            Category cat1 = new Category("Software"); cat1.setCategoryID(1L);
            categories.put(1L, cat1);
        }

        private static User user(int id, String name, String email, String pw, String role, boolean verified, String tok) {
            User u = new User();
            u.setId(id); u.setName(name); u.setEmail(email); u.setPassword(pw);
            u.setRole(role); u.setVerified(verified); u.setVerificationToken(tok);
            return u;
        }
    }
}
