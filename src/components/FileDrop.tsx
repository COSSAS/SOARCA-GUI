import { Button, Icon, ThemeSize, ThemeVariant } from "@/components";
import { IconTrash, IconUpload } from "@tabler/icons-react";
import React, { useCallback, useId, useState } from "react";
import styled from "styled-components";

const FileDropWrapper = styled.div`
  position: relative;
`;

const HiddenInput = styled.input`
  position: absolute;

  overflow: hidden;

  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  border: 0;

  white-space: nowrap;

  clip-path: inset(50%);
`;

const DropZone = styled.div<{
  $isDragActive: boolean;
  $hasError: boolean;
}>`
  cursor: pointer;

  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.spacing.md};
  align-items: center;
  justify-content: center;

  min-height: 12rem;
  margin-bottom: ${({ theme }) => theme.spacing.lg};
  border: 2px dashed
    ${({ theme, $isDragActive, $hasError }) =>
      $hasError
        ? theme.colors.error.border
        : $isDragActive
          ? theme.colors.info.border
          : theme.colors.border.medium};
  border-radius: ${({ theme }) => theme.radius.md};

  text-align: center;

  background-color: ${({ theme, $isDragActive }) =>
    $isDragActive ? theme.colors.info.bg : theme.colors.background.secondary};

  transition: all ${({ theme }) => theme.transitions.base};

  &:hover {
    border-color: ${({ theme }) => theme.colors.info.border};
    background-color: ${({ theme }) => theme.colors.info.bg};
  }

  input:focus-visible + label & {
    border-color: ${({ theme }) => theme.colors.info.border};
    outline: 2px solid ${({ theme }) => theme.colors.primary.main};
    outline-offset: 2px;
  }

  /* Disabled state comes from the hidden file input right before the label. */
  input:disabled + label & {
    cursor: not-allowed;
    border-color: ${({ theme }) => theme.colors.border.medium};
    opacity: ${({ theme }) => theme.interactions.disabledOpacity};
    background-color: ${({ theme }) => theme.colors.background.secondary};
  }
`;

const DropZoneText = styled.p`
  font: ${({ theme }) => theme.typography.body.font};
  color: ${({ theme }) => theme.colors.text.secondary};
`;

const DropZoneHint = styled.span`
  font: ${({ theme }) => theme.typography.small.font};
  color: ${({ theme }) => theme.colors.text.tertiary};
`;

const FileName = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.spacing.sm};
  align-items: center;

  margin-top: ${({ theme }) => theme.spacing.md};

  font: ${({ theme }) => theme.typography.bodyMedium.font};
  color: ${({ theme }) => theme.colors.text.primary};
`;

export interface FileDropProps extends React.HTMLAttributes<HTMLDivElement> {
  $fileName?: string;
  $onChange: (content: string, filename?: string) => void;
  $onRemove?: () => void;
  $accept?: string;
  disabled?: boolean;
  $hasError?: boolean;
  $inputId?: string;
  $required?: boolean;
}

/**
 * FileDrop
 *
 * Simple drag-and-drop and file picker component for single-file uploads.
 * Uses `onChange(content, filename?)` to deliver the file contents to the parent.
 * @param $fileName - Optional currently selected filename to display.
 * @param $onChange - Called with (content, filename) when a file is selected or dropped.
 * @param $onRemove - Optional callback when the remove button is clicked.
 * @param $accept - File extension filter (e.g. ".json"). Defaults to ".json".
 * @param disabled - When true, disables interactions.
 * @param $hasError - When true the drop zone shows an error border. The page shows the error message itself.
 * @example
 * <FileDrop $onChange={(content, filename) => setFile(content)} $accept=".json" />
 */
export const FileDrop: React.FC<FileDropProps> = ({
  $fileName,
  $onChange,
  $onRemove,
  $accept = ".json",
  disabled,
  $hasError = false,
  $inputId,
  $required,
  ...rest
}) => {
  const [isDragActive, setIsDragActive] = useState(false);
  const fallbackId = useId();
  const inputId = $inputId ?? fallbackId;

  const readFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result as string;
        $onChange(content, file.name);
      };
      reader.onerror = () => {
        // propagate empty content on error so parent can show message
        $onChange("", file.name);
      };
      reader.readAsText(file);
    },
    [$onChange],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLLabelElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (disabled) return;
      setIsDragActive(false);
      const files = e.dataTransfer.files;
      if (files && files.length > 0) {
        const file = files[0];
        if ($accept && !file.name.endsWith($accept)) {
          $onChange("", file.name);
          return;
        }
        readFile(file);
      }
    },
    [$accept, disabled, $onChange, readFile],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent<HTMLLabelElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (disabled) return;
      setIsDragActive(true);
    },
    [disabled],
  );

  const handleDragLeave = useCallback(
    (e: React.DragEvent<HTMLLabelElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragActive(false);
    },
    [],
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        const file = files[0];
        if ($accept && !file.name.endsWith($accept)) {
          $onChange("", file.name);
          return;
        }
        readFile(file);
      }
    },
    [$accept, $onChange, readFile],
  );

  return (
    <FileDropWrapper {...rest}>
      <HiddenInput
        id={inputId}
        type="file"
        accept={$accept}
        onChange={handleFileSelect}
        disabled={disabled}
        aria-required={$required || undefined}
      />
      <label
        htmlFor={inputId}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <DropZone $isDragActive={isDragActive} $hasError={$hasError}>
          <Icon $icon={IconUpload} $size={ThemeSize.Large} />
          <DropZoneText>Click to browse or drag a file here</DropZoneText>
          <DropZoneHint>Only {$accept} files are accepted</DropZoneHint>
          {$fileName && (
            <FileName>
              {$fileName}
              <Button
                $variant={ThemeVariant.Error}
                disabled={disabled}
                title="Remove file"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  $onRemove?.();
                }}
              >
                <Icon $icon={IconTrash} />
              </Button>
            </FileName>
          )}
        </DropZone>
      </label>
    </FileDropWrapper>
  );
};

export default FileDrop;
