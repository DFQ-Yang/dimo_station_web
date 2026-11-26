import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const r2 = new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
});

const bucket = process.env.R2_BUCKET_NAME!;

export async function getUploadURL(key: string, contentType: string) {
    return getSignedUrl(
        r2,
        new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            ContentType: contentType,
        }),
        { expiresIn: 300 }
    );
}

export async function getDownloadURL(key: string, fileName = "download") {
    const safeName = fileName.replace(/[\r\n"\\]/g, "_");
    const encoded = encodeURIComponent(safeName);
    return getSignedUrl(
        r2,
        new GetObjectCommand({
            Bucket: bucket,
            Key: key,
            ResponseContentDisposition: `attachment; filename="${encoded}"; filename*=UTF-8''${encoded}`,
            ResponseContentType: "application/octet-stream",
        }),
        { expiresIn: 300 }
    );
}

export async function fileExists(key: string): Promise<boolean> {
    return r2.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
        .then(() => true)
        .catch(() => false);
}

export async function deleteFile(key: string) {
    await r2.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}
