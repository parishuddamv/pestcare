package com.pestcare.notification;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "notification_logs")
@Getter
@Setter
public class NotificationLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String channel;   // WHATSAPP / SMS / LOG
    private String recipient;
    private String event;
    private String message;
    private String status;    // SENT / FAILED / SKIPPED
    private String error;
    private LocalDateTime createdAt = LocalDateTime.now();
}
