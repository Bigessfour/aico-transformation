import { TextBoxComponent } from "@syncfusion/ej2-react-inputs";

export interface StaffTextBoxProps {
  value: string;
  onValueChange: (value: string) => void;
  type?: string;
  placeholder?: string;
}

/** Syncfusion TextBox with `input` + `change` so Enter-submit sees the latest value. */
export function StaffTextBox({ value, onValueChange, type, placeholder }: StaffTextBoxProps) {
  const sync = (e: { value?: string | number | null }) => {
    onValueChange(String(e.value ?? ""));
  };
  return (
    <TextBoxComponent
      cssClass="e-bigger"
      type={type}
      placeholder={placeholder}
      floatLabelType="Never"
      value={value}
      input={sync}
      change={sync}
    />
  );
}