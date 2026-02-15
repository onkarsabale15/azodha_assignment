/**
 * Error metadata extracted from stack traces.
 * Used for structured error logging and diagnostics.
 */
export interface ErrorMetadata {
    stack?: string;
    file?: string;
    line?: number;
    function?: string;
}

/**
 * Extract error metadata from an Error object.
 * Parses the stack trace to get file, line, and function information.
 */
export function extractErrorMetadata(error: Error): ErrorMetadata {
    const metadata: ErrorMetadata = {
        stack: error.stack,
    };

    if (!error.stack) {
        return metadata;
    }

    const stackLines = error.stack.split('\n');

    for (let i = 1; i < stackLines.length; i++) {
        const line = stackLines[i].trim();

        // Match: "at FunctionName (C:\\path\\to\\file.ts:45:10)"
        // or:    "at C:\\path\\to\\file.ts:45:10"
        const match = line.match(/at\s+(?:([^\s]+)\s+\()?([^:]+):(\d+):(\d+)\)?/);

        if (match) {
            const [, functionName, filePath, lineNumber] = match;
            const fileName = filePath.split(/[\\/]/).pop() || filePath;

            metadata.function = functionName || 'anonymous';
            metadata.file = fileName;
            metadata.line = parseInt(lineNumber, 10);

            break;
        }
    }

    return metadata;
}

/**
 * Format error metadata for human-readable logging.
 */
export function formatErrorMetadata(metadata: ErrorMetadata): string {
    const parts: string[] = [];

    if (metadata.file) {
        parts.push(`file=${metadata.file}`);
    }
    if (metadata.line) {
        parts.push(`line=${metadata.line}`);
    }
    if (metadata.function) {
        parts.push(`function=${metadata.function}`);
    }

    return parts.join(' ');
}

/**
 * Extract full file path from error stack (useful for debugging tools).
 */
export function extractFilePath(error: Error): string | undefined {
    if (!error.stack) {
        return undefined;
    }

    const stackLines = error.stack.split('\n');

    for (let i = 1; i < stackLines.length; i++) {
        const line = stackLines[i].trim();
        const match = line.match(/at\s+(?:[^\s]+\s+\()?([^:]+):\d+:\d+\)?/);

        if (match) {
            return match[1];
        }
    }

    return undefined;
}
