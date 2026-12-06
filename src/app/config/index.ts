import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env") });

export default {
    node_env: process.env.NODE_ENV,
    port: process.env.PORT,
    database_url: process.env.DATABASE_URL,
    app_url: process.env.APP_URL,
    bcrypt_salt_rounds: process.env.BCRYPT_SALT_ROUNDS,

    // JWT Variables
    jwt_secret_key: process.env.JWT_SECRET_KEY!,
    jwt_secret_key_expires_in: process.env.JWT_SECRET_KEY_EXPIRES_IN!,
    jwt_refresh_secret_key: process.env.JWT_REFRESH_SECRET_KEY!,
    jwt_refresh_secret_key_expires_in:
        process.env.JWT_REFRESH_SECRET_KEY_EXPIRES_IN!,

    // Stripe Credentials
    stripe_product_id: process.env.STRIPE_PRODUCT_ID,
    stripe_secret_key: process.env.STRIPE_SECRET_KEY!,
    stripe_price_id: process.env.STRIPE_PRICE_ID!,
    stripe_webhook_secret: process.env.STRIPE_WEBHOOK_SECRET!,

    // Redis Credentials
    redis_username: process.env.REDIS_USERNAME,
    redis_password: process.env.REDIS_PASSWORD,
    redis_socket_host: process.env.REDIS_SOCKET_HOST,
    redis_socket_port: process.env.REDIS_SOCKET_PORT,

    // SMTP Credentials
    smtp_user: process.env.SMTP_USER,
    smtp_password: process.env.SMTP_PASSWORD,
    email_sender: process.env.EMAIL_SENDER,

    // Google OAuth Credentials
    google_client_id: process.env.GOOGLE_CLIENT_ID,

    // Cloudinary Credentials
    cloudinary_cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    cloudinary_api_key: process.env.CLOUDINARY_API_KEY,
    cloudinary_api_secret: process.env.CLOUDINARY_API_SECRET,
    // cloudinary_url: process.env.CLOUDINARY_URL,

    // Admin Credentials
    admin_name: process.env.ADMIN_NAME,
    admin_email: process.env.ADMIN_EMAIL,
    admin_password: process.env.ADMIN_PASSWORD,

    // Test Landlord Credentials
    landlord_name: process.env.LANDLORD_NAME,
    landlord_email: process.env.LANDLORD_EMAIL,
    landlord_password: process.env.LANDLORD_PASSWORD,

    // Test Tenant Credentials
    tenant_name: process.env.TENANT_NAME,
    tenant_email: process.env.TENANT_EMAIL,
    tenant_password: process.env.TENANT_PASSWORD,
};
