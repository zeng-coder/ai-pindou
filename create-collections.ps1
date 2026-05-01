# Create stores collection
$command1 = @'
[{"TableName":"stores","CommandType":"INSERT","Command":"{\"insert\":\"stores\",\"documents\":[{\"_init\":true}]}"}]
'@
$command1 = $command1 -replace '\\', '\\\\'
& tcb db nosql execute -e cloud1-d1gjep4vzdcd45ab9 --command $command1 --json

# Create goods collection
$command2 = @'
[{"TableName":"goods","CommandType":"INSERT","Command":"{\"insert\":\"goods\",\"documents\":[{\"_init\":true}]}"}]
'@
$command2 = $command2 -replace '\\', '\\\\'
& tcb db nosql execute -e cloud1-d1gjep4vzdcd45ab9 --command $command2 --json
