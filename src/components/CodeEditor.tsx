import React, { useLayoutEffect, useRef } from "react";
import styled from "styled-components";

import { ScrollArea } from "./ScrollArea";

const EditorContainer = styled.div`
  width: 100%;
  margin-bottom: ${({ theme }) => theme.spacing.lg};
`;

const EditorFrame = styled.div<{
  $hasError?: boolean;
  $minHeight?: string;
  $readOnly?: boolean;
  $disabled?: boolean;
}>`
  resize: vertical;

  overflow: hidden;
  display: flex;
  flex-direction: column;

  width: 100%;
  height: ${({ $minHeight = "400px" }) => $minHeight};
  min-height: ${({ $minHeight = "400px" }) => $minHeight};
  border: 2px solid
    ${({ theme, $hasError }) =>
      $hasError ? theme.colors.error.border : theme.colors.border.medium};
  border-radius: ${({ theme }) => theme.radius.md};

  font: ${({ theme }) => theme.typography.code.font};
  color: ${({ theme }) => theme.colors.text.primary};

  background-color: ${({ theme }) => theme.colors.background.secondary};

  &:focus-within {
    border-color: ${({ theme, $hasError }) =>
      $hasError ? theme.colors.error.border : theme.colors.info.border};
    background-color: ${({ theme, $readOnly }) =>
      $readOnly
        ? theme.colors.background.secondary
        : theme.colors.background.primary};
  }

  ${({ theme, $disabled }) =>
    $disabled &&
    `
      cursor: not-allowed;
      opacity: ${theme.interactions.disabledOpacity};
    `}
`;

const EditorScrollArea = styled(ScrollArea)`
  flex: 1;
`;

const EditorTextarea = styled.textarea`
  resize: none;

  overflow: hidden;
  flex: 1 0 auto;

  width: 100%;
  min-height: 0;
  padding: ${({ theme }) => theme.spacing.md};
  border: none;

  font: inherit;

  background: transparent;
  outline: none;

  &:disabled {
    cursor: not-allowed;
  }
`;

const fitText = (textarea: HTMLTextAreaElement, viewport: HTMLDivElement) => {
  // Measure the text without the flex fill, so shortening it removes overflow.
  const scrollTop = viewport.scrollTop;
  textarea.style.flex = "none";
  textarea.style.height = "0px";
  textarea.style.height = `${textarea.scrollHeight}px`;
  textarea.style.removeProperty("flex");
  viewport.scrollTop = scrollTop;
};

export interface CodeEditorProps extends Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  "value" | "defaultValue" | "onChange" | "id"
> {
  $value: string;
  $onChange?: (value: string) => void;
  $hasError?: boolean;
  $minHeight?: string;
  $required?: boolean;
  /** Id of the textarea, so a label can point to it. */
  $inputId?: string;
}

/**
 * A simple, styled textarea intended for editing code or preformatted text.
 * It is a controlled component and relies on `$value` / `$onChange` for state.
 * @param $value - Current text content of the editor.
 * @param $onChange - Callback invoked with new text when the content changes.
 * @param placeholder - Optional placeholder text when editor is empty.
 * @param disabled - When true the editor is non-editable and shows disabled visuals.
 * @param $hasError - When true the editor displays an error border state.
 * @param $minHeight - Optional CSS min-height for the editor area (defaults to `400px`).
 * @param $inputId - Optional id of the textarea, for a `<label htmlFor>`.
 * @example:
 * <CodeEditor
 *   $value={source}
 *   $onChange={setSource}
 *   placeholder="Paste JSON here"
 * />
 */
export const CodeEditor: React.FC<CodeEditorProps> = ({
  $value,
  $onChange,
  placeholder,
  disabled,
  readOnly,
  $hasError,
  $minHeight,
  $required,
  $inputId,
  className,
  style,
  ...rest
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (ref.current && viewportRef.current)
      fitText(ref.current, viewportRef.current);
  }, [$value, placeholder]);
  useLayoutEffect(() => {
    const textarea = ref.current;
    const viewport = viewportRef.current;
    if (!textarea || !viewport) return;
    let width = textarea.clientWidth;
    const observer = new ResizeObserver(() => {
      if (textarea.clientWidth === width) return;
      width = textarea.clientWidth;
      fitText(textarea, viewport);
    });
    observer.observe(textarea);
    return () => observer.disconnect();
  }, []);

  return (
    <EditorContainer className={className} style={style}>
      <EditorFrame
        $hasError={$hasError}
        $minHeight={$minHeight}
        $readOnly={readOnly}
        $disabled={disabled}
      >
        <EditorScrollArea ref={viewportRef} verticalOnly fillHeight>
          <EditorTextarea
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            {...rest}
            ref={ref}
            id={$inputId}
            value={$value}
            onChange={(e) => $onChange?.(e.target.value)}
            placeholder={placeholder}
            disabled={disabled}
            readOnly={readOnly}
            aria-required={$required || undefined}
          />
        </EditorScrollArea>
      </EditorFrame>
    </EditorContainer>
  );
};

export default CodeEditor;
