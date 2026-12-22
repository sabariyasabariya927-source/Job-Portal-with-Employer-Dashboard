package com.jobportal.backend.service;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class PasswordService {

    private final BCryptPasswordEncoder encoder =
            new BCryptPasswordEncoder();

    public String encode(String password) {
        return encoder.encode(password);
    }

    public boolean matches(String password, String encodedPassword) {
        if (password == null || encodedPassword == null) {
            return false;
        }

        if (!isEncoded(encodedPassword)) {
            return password.equals(encodedPassword);
        }

        return encoder.matches(password, encodedPassword);
    }

    public boolean isEncoded(String password) {
        return password != null
                && password.startsWith("$2");
    }
}
