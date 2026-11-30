import {
  DynamoDBClient,
  ScanCommand,
  UpdateItemCommand,
} from "@aws-sdk/client-dynamodb";

const tableName = process.env.TABLE_NAME;

if (!tableName) {
  throw new Error("TABLE_NAME is required");
}

const client = new DynamoDBClient({ region: "eu-west-2" });
let lastEvaluatedKey;
let updated = 0;

do {
  const page = await client.send(
    new ScanCommand({
      TableName: tableName,
      ExclusiveStartKey: lastEvaluatedKey,
      ProjectionExpression: "#PK, #SK",
      FilterExpression:
        "begins_with(#PK, :customer) AND begins_with(#SK, :job) AND attribute_not_exists(#PM)",
      ExpressionAttributeNames: {
        "#PK": "PK",
        "#SK": "SK",
        "#PM": "payment_method",
      },
      ExpressionAttributeValues: {
        ":customer": { S: "customer_" },
        ":job": { S: "job_" },
      },
    })
  );

  for (const { PK, SK } of page.Items ?? []) {
    await client.send(
      new UpdateItemCommand({
        TableName: tableName,
        Key: { PK, SK },
        UpdateExpression: "SET #PM = :none",
        ExpressionAttributeNames: {
          "#PK": "PK",
          "#PM": "payment_method",
        },
        ExpressionAttributeValues: { ":none": { S: "none" } },
      })
    );
    updated += 1;
  }

  lastEvaluatedKey = page.LastEvaluatedKey;
} while (lastEvaluatedKey);

console.log(`Updated ${updated} jobs`);
