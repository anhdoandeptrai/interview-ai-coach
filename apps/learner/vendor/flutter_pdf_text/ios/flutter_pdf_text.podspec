Pod::Spec.new do |s|
  s.name             = 'flutter_pdf_text'
  s.version          = '0.9.0'
  s.summary          = 'Extract text from PDF documents on iOS and Android.'
  s.description      = 'Flutter plugin for extracting text from local PDF documents.'
  s.homepage         = 'https://github.com/FaFre/flutter-pdf-text'
  s.license          = { :file => '../LICENSE' }
  s.author           = { 'Alessio Luciani' => 'https://github.com/FaFre' }
  s.source           = { :path => '.' }
  s.source_files     = 'Classes/**/*'
  s.dependency 'Flutter'
  s.platform = :ios, '11.0'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.swift_version = '5.0'
end
