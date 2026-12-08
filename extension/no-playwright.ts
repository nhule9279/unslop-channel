/**
 * Stands in for playwright-core in the extension bundle (#127). The CLI's Chrome reader loads
 * playwright-core on demand; the extension reads transcripts in a background tab instead and
 * never calls that reader. If it ever did, the import fails and the reader reports it.
 */
throw new Error("the browser automation library is not part of the extension");
export {};
