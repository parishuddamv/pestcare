package com.pestcare.notification;

import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** Sends a notification only after the surrounding transaction commits, so customers never hear about rolled-back work. */
@Component
public class Notifier {

    private final NotificationService service;

    public Notifier(NotificationService service) {
        this.service = service;
    }

    public void send(String phone, NotificationEvent event, String... params) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    service.notify(phone, event, params);
                }
            });
        } else {
            service.notify(phone, event, params);
        }
    }
}
