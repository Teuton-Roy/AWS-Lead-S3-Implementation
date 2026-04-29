$(document).ready(function() {
    let EntityName;
    let EntityID;
    let awsRegion;
    let Access_Key;
    let basicURL;
    let bucketName;
    let Secret_key;
    let serviceName;
    let BucketUrl;
    let lead;
    let account;
    let opportunity;
    let recordfolderName;
    let prefix = "";
    let LoginUuserPrifile;
    let isAdminUser = false;
    $('#dropbox').click(function() {
      $('#fileInput').click();
    });
  
    $('#dropbox').on('dragover', function(e) {
      e.preventDefault();
      $(this).css('background-color', '#e9ecef');
    });
  
    $('#dropbox').on('dragleave', function() {
      $(this).css('background-color', '#f8f9fa');
    });
  
    $('#dropbox').on('drop', function(e) {
      e.preventDefault();
      $(this).css('background-color', '#f8f9fa');
      
      const files = e.originalEvent.dataTransfer.files;
      handleFileSelection(files);
    });
  
    $('#fileInput').change(function(e) {
      const files = e.target.files;
      handleFileSelection(files);
    });
  
    function handleFileSelection(files) {
      const fileNames = Array.from(files).map(file => file.name);
      $('#dropbox').html(`<div class="dropzone-desc"><i class="glyphicon glyphicon-upload-alt"></i><p>${fileNames.join(", ")}</p></div>`);
    }
    function showLoader() {
      $("#loader").css("display", "flex");
     }
  
    function hideLoader() {
        $("#loader").css("display", "none");
    }
    $('#uploadFilesButton').click(function() {
      Swal.fire({
          text: "Files are uploaded successfully!",
          timer: 2000,
          showConfirmButton: false
      });
      hideLoader();
      $('#uploadModal').modal('hide');
  });
  
  
  $('#uploadModal').on('shown.bs.modal', function () {
    $('#uploadFilesButton').trigger('focus');
  });
  
   $('#uploadModal').on('hidden.bs.modal', function () {
      $('#fileInput').val('');
    });
      ZOHO.embeddedApp.on("PageLoad", function (payloaddata) {
        showLoader();
        EntityName = payloaddata.Entity;
        EntityID = payloaddata.EntityId;
        let last8Digits = EntityID.slice(-8);
        ZOHO.CRM.CONFIG.getCurrentUser().then( function( LoginUserDatadata ){
         // console.log( LoginUserDatadata );
          LoginUuserPrifile = LoginUserDatadata.users[0].profile.name;
          if (LoginUuserPrifile === "Administrator") {
              isAdminUser = true;
          } else {
              isAdminUser = false;
              $("#deleteMultipleFilesButton").hide();
          }
        });
        ZOHO.CRM.API.getRecord({
          Entity: EntityName,
          approved: "both",
          RecordID: EntityID
        }).then(function (recorddata) {
            recordfolderName = recorddata.data[0].Full_Name + "_" + last8Digits;
          fetchOrgVariables();
        });
    });
    ZOHO.embeddedApp.init();
    
    function fetchOrgVariables() {
        showLoader();
        const orgvariabledata = {
          apiKeys: ["Access_Key", "AWS_Region", "Basic_Url", "Bucket_Name", "Secret_access_key", "Service_Name", "Lead", "Account", "Opportunity"]
        };
      
        ZOHO.CRM.API.getOrgVariable(orgvariabledata).then(function (orgResponsedata) {
          if (orgResponsedata && orgResponsedata.Success) {
            const content = orgResponsedata.Success.Content;
            Access_Key = content.Access_Key?.value || "";
            awsRegion = content.AWS_Region?.value || "";
            basicURL = content.Basic_Url?.value || "";
            bucketName = content.Bucket_Name?.value || "";
            Secret_key = content.Secret_access_key?.value || "";
            serviceName = content.Service_Name?.value || "";
            lead = content.Lead?.value || "";
            account = content.Account?.value || "";
            opportunity = content.Opportunity?.value || "";
      
            setBucketUrl();
            configureAWS();
            checkAndCreateFolder(); 
          } else {
          //  console.error("Failed to fetch org variables.");
            hideLoader();
          }
        }).catch(function (error) {
          //console.error("Error fetching org variables:", error);
          hideLoader();
        });
      }
    
    function setBucketUrl() {
        prefix = lead;
        BucketUrl = `${basicURL}?list-type=2&prefix=${prefix}`;
       // console.log("BucketUrl set to:", BucketUrl);
      }
  
      function configureAWS() {
        if (Access_Key && Secret_key && awsRegion) {
          AWS.config.update({
            accessKeyId: Access_Key,
            secretAccessKey: Secret_key,
            region: awsRegion
          });
          //console.log("AWS Configured Successfully!");
        } else {
        //   console.error("Missing AWS Credentials! Unable to configure AWS.");
          hideLoader();
        }
      }
  
  
  function checkAndCreateFolder() {
    showLoader();
    if (!bucketName || !prefix) {
       console.error("Bucket name or prefix is missing!");
        hideLoader();
    }
  
    const s3 = new AWS.S3();
    const folderPath = `${prefix}${recordfolderName}/`;
  
    const params = {
        Bucket: bucketName,
        Prefix: folderPath,
        MaxKeys: 1
    };
  
    s3.listObjectsV2(params, function (err, data) {
        if (err) {
            console.error("Error checking folder existence:", err);
            hideLoader();
            return;
        }
  
        if (data.Contents && data.Contents.length > 0) {
            listFilesInFolder(recordfolderName);
        } else {
            createS3Folder(recordfolderName);
        }
    });
  }
    function createS3Folder(folderName) {
      showLoader();
        const s3 = new AWS.S3();
        const params = {
            Bucket: bucketName,
            Key: `${prefix}${folderName}/`, 
            Body: "",
        };
  
        s3.putObject(params, function (err, data) {
            if (err) {
                console.error("Error creating folder:", err);
                hideLoader();
            } else {
                console.log("Folder created successfully:", folderName);
                listFilesInFolder(folderName);
            }
        });
    }
    function listFilesInFolder(folderName, continuationToken = null, allFiles = []) {
        showLoader();
        if ($.fn.DataTable.isDataTable("#myTable")) {
            $("#myTable").DataTable().clear().destroy();
        }
        const s3 = new AWS.S3();
        const params = {
            Bucket: bucketName,
            Prefix: `${prefix}${folderName}/`
        };
    
        if (continuationToken) {
            params.ContinuationToken = continuationToken;
        }
        s3.listObjectsV2(params, function (err, data) {
            if (err) {
                console.error("Error listing files:", err);
                hideLoader();
            }
  
            let files = (data.Contents || []).filter(file => file.Size > 0);
            allFiles.push(...files);
            if (data.IsTruncated) {
                showLoader();
                listFilesInFolder(folderName, data.NextContinuationToken, allFiles);
             //   console.log("All trancated:", listFilesInFolder);
            } else {
                showLoader();
              //  console.log("All Files:", files);
                if (allFiles.length === 0) {  
                    $("#folderFilesListBody").empty().append(`<tr><td colspan="5" class="text-center">No files found</td></tr>`);
                    hideLoader();
                }
                displayFiles(allFiles);
            }
        });
    }
    function displayFiles(files) {
      showLoader();
      $("#folderFilesListBody").empty();
      if ($.fn.DataTable.isDataTable("#myTable")) {
          $("#myTable").DataTable().clear().destroy();
      }
  
      files.sort((a, b) => new Date(b.LastModified) - new Date(a.LastModified));
  
      let urlPromises = files.map(file => {
          return new Promise(resolve => {
              let fileName = file.Key.split('/').pop();
              let fileSize = (file.Size / 1024).toFixed(2) + " KB";
              let fileKey = file.Key;
              let fileExtension = fileName.split('.').pop().toLowerCase();
              let fileIcon = getFileIcon(fileExtension);
              let createdTime = new Date(file.LastModified).toLocaleString();
  
              generatePresignedUrl(fileKey, function (presignedUrl) {
                  let deleteButton = isAdminUser ? `
                      <button class="btn btn-sm btn-danger deleteSingleFile" data-file-key="${fileKey}">
                          <i class="fas fa-trash-alt"></i>
                      </button>` : "";
  
                  let row = `
                      <tr>
                          <td><input type="checkbox" class="folderFileCheckbox" data-file-key="${fileKey}" ${!isAdminUser ? "disabled" : ""}></td>
                          <td class="px-5">
                              <i class="${fileIcon}"></i> 
                              <a href="${presignedUrl}" target="_blank" class="file-download-link">${fileName}</a>
                          </td>
                          <td class="px-5">${fileSize}</td>
                          <td class="px-5">${createdTime}</td>
                          <td class="px-5">${deleteButton}</td>
                      </tr>
                  `;
                  resolve(row);
              });
          });
      });
  
      Promise.all(urlPromises).then(resolvedRows => {
          $("#folderFilesListBody").append(resolvedRows.join(""));
          $("#myTable").DataTable({
              paging: true,
              searching: true,
              ordering: true,
              pageLength: 10,
              destroy: true
          });
  
          if (!isAdminUser) {
              $("#deleteMultipleFilesButton").hide();
          }
  
          hideLoader();
      });
  }
  $("#folderFilesListBodyCheckboxAll").click(function () {
    if (isAdminUser) {
        $(".folderFileCheckbox").prop("checked", this.checked);
        toggleDeleteButton();
    }
  });
  
  $(document).on("change", ".folderFileCheckbox", function () {
    $("#folderFilesListBodyCheckboxAll").prop("checked", $(".folderFileCheckbox:checked").length === $(".folderFileCheckbox").length);
    toggleDeleteButton();
  });
  
  function toggleDeleteButton() {
    if ($(".folderFileCheckbox:checked").length > 0 && isAdminUser) {
        $("#deleteMultipleFilesButton").show();
    } else {
        $("#deleteMultipleFilesButton").hide();
    }
  }
  
  $(document).on("click", ".deleteSingleFile", function () {
    if (!isAdminUser) return;
    let fileKey = $(this).data("file-key");
    deleteFile(fileKey);
  });
  
  $("#deleteMultipleFilesButton").click(function () {
    if (!isAdminUser) return;
    let selectedFiles = $(".folderFileCheckbox:checked").map(function () {
        return $(this).data("file-key");
    }).get();
    deleteMultipleFiles(selectedFiles);
  });
  
  function deleteFile(fileKey) {
    Swal.fire({
        text: "Are you sure? This file will be permanently deleted.",
        showCancelButton: true,
        confirmButtonColor: "#d33",
        cancelButtonColor: "#3085d6",
        confirmButtonText: "Delete"
    }).then((result) => {
        if (result.isConfirmed) {
            showLoader();
            const s3 = new AWS.S3();
            const params = {
                Bucket: bucketName,
                Key: fileKey
            };
  
            s3.deleteObject(params, function (err, data) {
                hideLoader();
                if (err) {
                    console.error("Error deleting file:", err);
                    Swal.fire("Error", "Failed to delete file. Please try again.", "error");
                } else {
                    //console.log("File deleted successfully:", fileKey);
                    Swal.fire({
                        text: "The file has been deleted successfully.",
                        timer: 3000,
                        showConfirmButton: false
                    });
  
                    listFilesInFolder(recordfolderName);
                   // displayFiles(allFiles);
                }
            });
        }
    });
  }
  
  function deleteMultipleFiles(fileKeys) {
      Swal.fire({
        text: `This action will permanently delete ${fileKeys.length} file(s). Do you want to continue?`,
        showCancelButton: true,
        confirmButtonColor: "#d33",
        cancelButtonColor: "#3085d6",
        confirmButtonText: `Yes, Delete ${fileKeys.length} file(s)!`
    }).then((result) => {
        if (result.isConfirmed) {
            showLoader();
            const s3 = new AWS.S3();
            let deleteParams = {
                Bucket: bucketName,
                Delete: {
                    Objects: fileKeys.map(key => ({ Key: key }))
                }
            };
  
            s3.deleteObjects(deleteParams, function (err, data) {
                hideLoader(); 
                if (err) {
                    Swal.fire("Error", "Failed to delete files. Please try again.", "error");
                } else {
                   // console.log("Files deleted successfully:", data);
                    Swal.fire({
                      text: `${fileKeys.length} file(s) have been deleted.`,
                      timer: 2000,
                      showConfirmButton: false
                  });
                 listFilesInFolder(recordfolderName);
                 $('#folderFilesListBodyCheckboxAll').prop('checked', false);
                 $("#deleteMultipleFilesButton").hide();
                }
                hideLoader();
            });
        }
    });
  }
  
      function generatePresignedUrl(fileKey, callback) {
        const s3 = new AWS.S3();
        const params = {
            Bucket: bucketName,
            Key: fileKey,
            Expires: 60 * 60 * 24 * 7
        };
  
        s3.getSignedUrl('getObject', params, function (err, url) {
            if (err) {
                console.error("Error generating pre-signed URL:", err);
                callback("#");
            } else {
                callback(url);
            }
        });
      }
    let selectedFiles = []; 
    $('#uploadModal').on('shown.bs.modal', function () {
      $('#uploadFilesButton').trigger('focus');
    });
  
    $('#uploadModal').on('hidden.bs.modal', function () {
      selectedFiles = []; 
      $('#dropbox').html(`
          <div class="dropzone-desc">
              <i class="glyphicon glyphicon-upload-alt"></i>
              <p>Drag & Drop or Click to upload</p>
          </div>
      `); 
      $('#fileInput').val(""); 
  });
  
  
    function handleFileSelection(files) {
        selectedFiles = Array.from(files);
        const fileNames = selectedFiles.map(file => file.name);
        $('#dropbox').html(`<div class="dropzone-desc"><i class="glyphicon glyphicon-upload-alt"></i><p>${fileNames.join(", ")}</p></div>`);
    }
  
    $('#addbuttonID').on('click', function () {
        //console.log("selectedFiles:",selectedFiles);
          $('#fileInput').val('');
          selectedFiles = [];
        });
  
    $('#uploadFilesButton').click(function () {
      if (!recordfolderName) {
        Swal.fire({
            text: "Folder name not found. Please try again.",
            timer: 2000,
            showConfirmButton: false
        });
            return;
        }
        
        if (selectedFiles.length === 0) {
          Swal.fire({
              text: "Oops! You haven’t selected any files to upload.",
              timer: 2000,
              showConfirmButton: false
          });
            return;
          }
         
        const folderPath = `${prefix}${recordfolderName}/`;
        uploadFilesToS3(selectedFiles, folderPath);
        });
  
        function uploadFilesToS3(files, folderPath) {
          showLoader();
          const s3 = new AWS.S3();
          let uploadedCount = 0;
          let lastUploadedFile = null;
      
          files.forEach((file) => {
              const fileKey = folderPath + file.name;
              const params = {
                  Bucket: bucketName,
                  Key: fileKey,
                  Body: file,
                  ContentType: file.type
              };
      
              s3.upload(params, function (err, data) {
                  if (err) {
                      console.error("Error uploading file:", file.name, err);
                      hideLoader();
                  } else {
                      lastUploadedFile = {
                          file: file,
                          name: file.name,
                          time: new Date().toLocaleString()
                      };
      
                      const func_name = "remove_drawing_files";
                      const req_data = {
                          "arguments": JSON.stringify({
                              "RecordID": EntityID,
                              "folderName": file.name,
                              "ModuleName": EntityName,
                              "Lead_Latest_Uploaded_Drawing_file":`${lastUploadedFile.name} (${lastUploadedFile.time})`
                          })
                      };
      
                      ZOHO.CRM.FUNCTIONS.execute(func_name, req_data).then(function (removedrawingfile) {
                        if (removedrawingfile && removedrawingfile.code === "success") {
                          const notifyFunc = "email_notification_on_file_upload_in_aws_s3_bucket";
                          const notifyData = {
                              "arguments": JSON.stringify({
                                  "RecordID": EntityID,
                                  "uploadedfolderName": file.name,
                                  "ModuleName": EntityName
                              })
                          };

                          ZOHO.CRM.FUNCTIONS.execute(notifyFunc, notifyData).then(function (uploadeddataResponse) {
                             // console.log(uploadeddataResponse);
                          });
                      } else {
                         // console.log("Email notification not triggered successfully.");
                          hideLoader();
                      }
                            
                      });
                    //   const latestFileInfo = `${lastUploadedFile.name} (${lastUploadedFile.time})`;
                    //   const updateConfig = {
                    //     Entity: EntityName,
                    //     APIData: {
                    //         id: EntityID,
                    //         Latest_Uploaded_Drawing_file: latestFileInfo
                    //     },
                    //     Trigger: ["workflow"]
                    // };

                    // ZOHO.CRM.API.updateRecord(updateConfig).then(function (updateResp) {
                    //     //console.log("Drawing_Upload field updated successfully:", updateResp);

                       
                    // });
                  }

      
                  uploadedCount++;
      
                  if (uploadedCount === files.length && lastUploadedFile) {
                      hideLoader();
                      Swal.fire({
                          text: `All ${files.length} file(s) uploaded successfully!`,
                          timer: 2000,
                          showConfirmButton: false
                      });
      
                      $('#uploadModal').modal('hide');
                      $('#fileInput').val('');
                      selectedFiles = [];
                      listFilesInFolder(recordfolderName);
                  }
              });
          });
      }
      

    function getFileIcon(extension) {
      const icons = {
          'png': 'fas fa-file-image text-primary',
          'jpg': 'fas fa-file-image text-primary',
          'jpeg': 'fas fa-file-image text-primary',
          'pdf': 'fas fa-file-pdf text-danger',
          'gif': 'fas fa-file-image text-primary',
          'webp': 'fas fa-file-image text-primary',
          'svg': 'fas fa-file-image text-primary',
          'txt': 'fas fa-file-alt text-muted',
          'csv': 'fas fa-file-csv text-warning',
          'zip': 'fas fa-file-archive text-secondary',
          'doc': 'fas fa-file-word text-primary',
          'docx': 'fas fa-file-word text-primary',
          'xls': 'fas fa-file-excel text-success',
          'xlsx': 'fas fa-file-excel text-success',
          'ppt': 'fas fa-file-powerpoint text-danger',
          'pptx': 'fas fa-file-powerpoint text-danger',
          
      };
      return icons[extension] || 'fas fa-file text-dark';
    }
  });
  