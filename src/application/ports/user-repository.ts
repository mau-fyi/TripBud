export interface UserRecord {
  id: string;
  username: string;
}

export interface UserRepository {
  findById(id: string): Promise<UserRecord | null>;
  findByUsername(username: string): Promise<UserRecord | null>;
  findManyByUsernames(usernames: string[]): Promise<UserRecord[]>;
  create(username: string): Promise<UserRecord>;
}
