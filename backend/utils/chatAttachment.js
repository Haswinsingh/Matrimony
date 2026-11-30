'use strict';

function isAuthorizedChatAttachment({ attachmentPath, attachmentUrl, conversationId, uid, bucket }) {
  if (
    typeof attachmentPath !== 'string' ||
    typeof attachmentUrl !== 'string' ||
    typeof conversationId !== 'string' ||
    typeof uid !== 'string' ||
    typeof bucket !== 'string' ||
    !bucket
  ) return false;

  const expectedPrefix = `chat-attachments/${conversationId}/${uid}/`;
  if (!attachmentPath.startsWith(expectedPrefix)) return false;
  const fileName = attachmentPath.slice(expectedPrefix.length);
  if (!fileName || fileName.includes('/') || fileName === '.' || fileName === '..') return false;

  try {
    const url = new URL(attachmentUrl);
    const encodedPrefix = `/v0/b/${encodeURIComponent(bucket)}/o/`;
    if (
      url.protocol !== 'https:' ||
      url.hostname !== 'firebasestorage.googleapis.com' ||
      url.port ||
      !url.pathname.startsWith(encodedPrefix) ||
      !url.searchParams.get('token')
    ) return false;
    return decodeURIComponent(url.pathname.slice(encodedPrefix.length)) === attachmentPath;
  } catch (_err) {
    return false;
  }
}

module.exports = { isAuthorizedChatAttachment };
