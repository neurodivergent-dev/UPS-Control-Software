import React from 'react';
import Markdown from 'react-native-markdown-display';
import { font, type, useDesign } from '../../constants/design';
import { formatAIOutputForMarkdown } from '../../services/aiService';

/** Text written by an AI model, in the type of the app. */
export const Report: React.FC<{ text: string }> = ({ text }) => {
  const d = useDesign();
  // Bold is its own font file here, so the weight must not be set on top of it
  const bold = { fontFamily: font.bold, fontWeight: 'normal' as const, color: d.ink };
  const code = { fontFamily: 'SpaceMono', fontSize: type.small, color: d.ink, backgroundColor: d.well, borderWidth: 0, borderRadius: 4 };
  return (
    <Markdown
      style={{
        body: { fontFamily: font.regular, fontSize: 17, lineHeight: 26, color: d.ink },
        paragraph: { marginTop: 0, marginBottom: 8 },
        bullet_list: { marginBottom: 8 },
        ordered_list: { marginBottom: 8 },
        strong: bold,
        heading1: { ...bold, fontSize: 22, lineHeight: 28, marginBottom: 8 },
        heading2: { ...bold, fontSize: 18, lineHeight: 26, marginBottom: 6 },
        heading3: { ...bold, fontSize: 16, lineHeight: 24, marginBottom: 4 },
        link: { color: d.ink, textDecorationLine: 'underline' },
        hr: { backgroundColor: d.idle, marginVertical: 8 },
        blockquote: { backgroundColor: d.paper, borderColor: d.idle, borderLeftWidth: 3 },
        table: { borderColor: d.idle },
        tr: { borderColor: d.idle },
        code_inline: { ...code, paddingHorizontal: 5 },
        code_block: { ...code, padding: 12 },
        fence: { ...code, padding: 12 },
      }}
    >
      {formatAIOutputForMarkdown(text)}
    </Markdown>
  );
};
