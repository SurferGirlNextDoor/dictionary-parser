// Validates that the dictionary text contains only expected characters.
const allowedCharsRegex = /^[\sA-Za-z\s;:\-(),ãäâáàåæÆëéèêÉïíîìöòóôðüÜúùûñçÇÞþý.½¼¾º°@§0-9"'=`~^!¿#\&[\]{}*+÷×/\\|_£$%<>]*$/gdm;

export function cleanCharacters(text: string): string {
  // Replace all newlines to be consistently `\n`.
  const newlineCleanedText = text.replace(/\r\n/g, '\n').trim();

  // Validate the expected characters in the file.
  if (!allowedCharsRegex.test(newlineCleanedText)) {
    throw new Error(`Found invalid characters in text`);
  }

  return newlineCleanedText;
}
