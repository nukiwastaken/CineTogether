!define MUI_LICENSEPAGE_CHECKBOX

; Tauri 2.11.1 includes this file before the WebView2 section. PREINSTALL runs
; in the later application section, so it cannot guard the bootstrapper.
Section "-Require Evergreen consent"
  IfSilent deny
  Push $0
  Push $1
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/P" $1
  IfErrors check_update deny
check_update:
  ClearErrors
  ${GetOptions} $0 "/UPDATE" $1
  IfErrors allow deny
allow:
  ClearErrors
  Pop $1
  Pop $0
  Goto done
deny:
  MessageBox MB_OK|MB_ICONSTOP "Run setup interactively and accept the Microsoft Edge WebView2 Runtime terms." /SD IDOK
  SetErrorLevel 1
  Quit
done:
SectionEnd
