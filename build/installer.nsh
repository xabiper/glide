; Lets Windows list Glide as a browser under Settings > Default apps.
!macro customInstall
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Glide" "" "Glide"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Glide\DefaultIcon" "" "$INSTDIR\Glide.exe,0"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Glide\shell\open\command" "" '"$INSTDIR\Glide.exe"'
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Glide\Capabilities" "ApplicationName" "Glide"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Glide\Capabilities" "ApplicationDescription" "A calm and quick web browser"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Glide\Capabilities" "ApplicationIcon" "$INSTDIR\Glide.exe,0"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Glide\Capabilities\URLAssociations" "http" "GlideURL"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Glide\Capabilities\URLAssociations" "https" "GlideURL"
  WriteRegStr HKCU "Software\Classes\GlideURL" "" "Glide web page"
  WriteRegStr HKCU "Software\Classes\GlideURL" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\GlideURL\DefaultIcon" "" "$INSTDIR\Glide.exe,0"
  WriteRegStr HKCU "Software\Classes\GlideURL\shell\open\command" "" '"$INSTDIR\Glide.exe" "%1"'
  WriteRegStr HKCU "Software\RegisteredApplications" "Glide" "Software\Clients\StartMenuInternet\Glide\Capabilities"
!macroend
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\RegisteredApplications" "Glide"
    DeleteRegKey HKCU "Software\Clients\StartMenuInternet\Glide"
    DeleteRegKey HKCU "Software\Classes\GlideURL"
  ${endIf}
!macroend
