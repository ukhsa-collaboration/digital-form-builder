Feature: File upload fields

  Background:
    Given the form "files" exists
    And the form "files-show-filenames-enabled" exists


  Scenario Outline: showFilenamesOnSummaryPage shows "Uploaded" or the filename correctly on summary pages
    And I navigate to the "<form>" form
    When I upload the file "passes.png"
    Then I see "<summaryValue>"
    Examples:
      | form                         | summaryValue |
      | files                        | Uploaded     |
      | files-show-filenames-enabled | passes.png   |


  Scenario: Uploading a file shows "You previously uploaded" message
    And I navigate to the "files" form
    When I upload the file "passes.png"
    And I navigate to "/files/file-one"
    Then I see "You previously uploaded the file ‘passes.png’"


  Scenario: Secure file uploads send valid HMAC headers using the form level upload url
    Given the form "files-secure" exists
    And I navigate to the "files-secure" form
    When I upload the file "passes.png"
    Then I see "Uploaded"

  Scenario: Secure file uploads are rejected when the form HMAC key does not match
    Given the form "files-secure-invalid-key" exists
    And I navigate to the "files-secure-invalid-key" form
    When I upload the file "passes.png"
    Then I see the upload error "There was an error uploading your file"
