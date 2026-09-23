export class UnsupportedImageError extends Error {
  constructor(message = "This file is not a JPEG, PNG, or WebP image.") {
    super(message);
    this.name = "UnsupportedImageError";
  }
}

export class InvalidImageError extends Error {
  constructor(message = "This image could not be processed.") {
    super(message);
    this.name = "InvalidImageError";
  }
}

export class LayoutError extends Error {
  constructor(message = "The pages could not be laid out.") {
    super(message);
    this.name = "LayoutError";
  }
}

export class PdfGenerationError extends Error {
  constructor(message = "The PDF could not be created.") {
    super(message);
    this.name = "PdfGenerationError";
  }
}
