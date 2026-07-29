import { MetadataCredentialsProvider } from '@ydbjs/auth/metadata';
import { Driver } from '@ydbjs/core';
import { query } from '@ydbjs/query';

let driverPromise;

export async function getSql() {
  if (!process.env.YDB_CONNECTION_STRING) {
    throw new Error('YDB_CONNECTION_STRING is not configured.');
  }

  if (!driverPromise) {
    driverPromise = (async () => {
      const driver = new Driver(process.env.YDB_CONNECTION_STRING, {
        credentialsProvider: new MetadataCredentialsProvider(),
      });
      await driver.ready();
      return driver;
    })();
  }

  const driver = await driverPromise;
  return query(driver);
}
