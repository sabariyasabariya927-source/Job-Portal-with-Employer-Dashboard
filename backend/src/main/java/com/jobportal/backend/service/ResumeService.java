package com.jobportal.backend.service;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.jobportal.backend.entity.Resume;
import com.jobportal.backend.repository.ResumeRepository;

@Service
public class ResumeService {

    private static final Logger log = LoggerFactory.getLogger(ResumeService.class);
    private static final Path RESUMES_DIR = Paths.get("uploads", "resumes").toAbsolutePath().normalize();
    private static final byte[] PDF_MAGIC = new byte[] { '%', 'P', 'D', 'F', '-' };

    @Autowired
    private ResumeRepository repo;

    public Resume addResume(Resume resume) {
        return repo.save(resume);
    }

    public List<Resume> getAllResumes() {
        return repo.findAll();
    }

    public Optional<Resume> getResumeById(Long id) {
        return repo.findById(id);
    }

    public Resume updateResume(Long id, Resume updatedResume) {

        Optional<Resume> result = repo.findById(id);

        if (result.isPresent()) {

            Resume resume = result.get();

            resume.setSkills(updatedResume.getSkills());
            resume.setEducation(updatedResume.getEducation());
            resume.setExperience(updatedResume.getExperience());

            return repo.save(resume);
        }

        return null;
    }

    public boolean isValidPdf(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return false;
        }
        String fileName = file.getOriginalFilename();
        if (fileName == null || !fileName.toLowerCase().endsWith(".pdf")) {
            return false;
        }
        String contentType = file.getContentType();
        if (contentType != null && !contentType.isBlank()
                && !contentType.equalsIgnoreCase("application/pdf")
                && !contentType.equalsIgnoreCase("application/octet-stream")) {
            return false;
        }
        try (InputStream in = file.getInputStream()) {
            byte[] header = in.readNBytes(PDF_MAGIC.length);
            return Arrays.equals(header, PDF_MAGIC);
        } catch (IOException e) {
            return false;
        }
    }

    public Resume uploadResume(Long id, MultipartFile file) throws IOException {

        Optional<Resume> result = repo.findById(id);

        if (result.isEmpty()) {
            return null;
        }

        if (!isValidPdf(file)) {
            return null;
        }

        if (!Files.exists(RESUMES_DIR)) {
            Files.createDirectories(RESUMES_DIR);
        }

        String newFileName = UUID.randomUUID() + ".pdf";
        Path filePath = RESUMES_DIR.resolve(newFileName).normalize();
        if (!filePath.startsWith(RESUMES_DIR)) {
            throw new IOException("Invalid upload path");
        }

        try (InputStream in = file.getInputStream()) {
            Files.copy(in, filePath, StandardCopyOption.REPLACE_EXISTING);
        }

        Resume resume = result.get();
        String oldPath = resume.getFilePath();
        resume.setFilePath("/uploads/resumes/" + newFileName);
        Resume saved = repo.save(resume);

        deleteStoredFileQuietly(oldPath);
        return saved;
    }

    public void deleteResume(Long id) {
        repo.findById(id).ifPresent(resume -> {
            String oldPath = resume.getFilePath();
            repo.deleteById(id);
            deleteStoredFileQuietly(oldPath);
        });
    }

    private void deleteStoredFileQuietly(String storedFilePath) {
        if (storedFilePath == null || storedFilePath.isBlank()) {
            return;
        }
        try {
            String fileName = Paths.get(storedFilePath).getFileName().toString();
            Path target = RESUMES_DIR.resolve(fileName).normalize();
            if (target.startsWith(RESUMES_DIR)) {
                Files.deleteIfExists(target);
            }
        } catch (Exception e) {
            log.warn("Could not remove old resume file '{}': {}", storedFilePath, e.getMessage());
        }
    }
}