package com.pestcare.storage;

/** Stores job photos and customer signatures. Local disk in development, Google Cloud Storage on GCP. */
public interface StorageService {

    /** Saves the bytes and returns a storage key to keep in the database. */
    String save(String folder, String extension, String contentType, byte[] data);

    byte[] load(String key);
}
