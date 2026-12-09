package com.pestcare.storage;

import com.google.cloud.storage.BlobId;
import com.google.cloud.storage.BlobInfo;
import com.google.cloud.storage.Storage;
import com.google.cloud.storage.StorageOptions;
import com.pestcare.common.ApiException;
import com.pestcare.config.AppProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.util.UUID;

/** Uses Application Default Credentials, i.e. the Cloud Run service account. Keep the bucket private. */
@Service
@ConditionalOnProperty(name = "app.storage.provider", havingValue = "gcs")
public class GcsStorageService implements StorageService {

    private final Storage storage;
    private final String bucket;

    public GcsStorageService(AppProperties props) {
        this.bucket = props.storage().gcsBucket();
        if (bucket == null || bucket.isBlank()) {
            throw new IllegalStateException("GCS_BUCKET must be set when STORAGE_PROVIDER=gcs");
        }
        this.storage = StorageOptions.getDefaultInstance().getService();
    }

    @Override
    public String save(String folder, String extension, String contentType, byte[] data) {
        String key = folder + "/" + UUID.randomUUID() + "." + extension;
        storage.create(BlobInfo.newBuilder(BlobId.of(bucket, key)).setContentType(contentType).build(), data);
        return key;
    }

    @Override
    public byte[] load(String key) {
        byte[] bytes = storage.readAllBytes(BlobId.of(bucket, key));
        if (bytes == null) throw ApiException.notFound("File");
        return bytes;
    }
}
