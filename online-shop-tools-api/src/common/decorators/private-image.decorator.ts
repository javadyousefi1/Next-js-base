import { applyDecorators, Header } from "@nestjs/common";

/** Headers for routes that stream a private image: never cached, never sniffed. */
export const PrivateImage = () =>
  applyDecorators(
    Header("Cache-Control", "private, no-store"),
    Header("X-Content-Type-Options", "nosniff"),
  );
