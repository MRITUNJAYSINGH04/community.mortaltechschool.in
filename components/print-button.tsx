/* Prints the page, or saves it as a PDF. */
"use client";

export const PrintButton = () => <button type="button" className="btn no-print" onClick={() => print()}>Print or save as PDF</button>;
